package iq.optimization;

import static iq.optimization.Planner.*;
import java.util.*;
import java.util.stream.Collectors;
import java.net.*;
import java.net.http.*;
import java.time.*;
import java.nio.charset.StandardCharsets;
import com.fasterxml.jackson.databind.*;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Component
public class Live implements Provider {
    private final ObjectMapper json;
    @org.springframework.beans.factory.annotation.Autowired(required=false)
    private Corridor corridor;
    private final HttpClient client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final Map<String,Cached> cache=new LinkedHashMap<>();
    private final Map<String,Long> next=new HashMap<>();
    record Cached(long expires,JsonNode value){}
    public Live(ObjectMapper json){this.json=json;}
    static String env(String key,String fallback){return System.getenv().getOrDefault(key,fallback);}
    static String encode(String q){return URLEncoder.encode(q,StandardCharsets.UTF_8);}
    synchronized JsonNode get(String url){
        long now=System.currentTimeMillis();
        Cached saved=cache.get(url);
        if(saved!=null&&saved.expires>now)return saved.value;
        URI uri=URI.create(url);
        String host=uri.getHost();
        if(next.getOrDefault(host,0L)-now>2500)
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,host+" is cooling down. Retry in 30 seconds.");
        for(int attempt=0;attempt<3;attempt++){
            try{
                long delay=next.getOrDefault(host,0L)-System.currentTimeMillis();
                if(delay>0)Thread.sleep(delay);
                var req=HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(15))
                    .header("User-Agent",env("PROVIDER_AGENT","DetourIQ/1.0 (interactive journey planner)")).build();
                next.put(host,System.currentTimeMillis()+1100);
                var res=client.send(req,HttpResponse.BodyHandlers.ofString());
                if(res.statusCode()==429){
                    next.put(host,System.currentTimeMillis()+60000);
                    throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,host+" reached its request limit. Retry in one minute.");
                }
                if(res.statusCode()==400&&url.contains("/v1/driving/"))throw invalid("No driving route available between those points.");
                if(res.statusCode()>=500&&attempt<2){next.put(host,System.currentTimeMillis()+(1200L<<attempt));continue;}
                if(res.statusCode()!=200)break;
                JsonNode node=json.readTree(res.body());
                if(node==null)break;
                if(cache.size()>=100)cache.remove(cache.keySet().iterator().next());
                cache.put(url,new Cached(System.currentTimeMillis()+(url.contains("/search?")?86400000L:900000L),node));
                return node;
            }catch(InterruptedException e){Thread.currentThread().interrupt();break;}
            catch(java.io.IOException e){
                if(e instanceof java.net.http.HttpTimeoutException)break;
                next.put(host,System.currentTimeMillis()+(1200L<<attempt));
            }
        }
        next.put(host,System.currentTimeMillis()+30000);
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,host+" unavailable. Please retry in a minute.");
    }
    Point geocode(String name,String coords){
        var match=coords==null?Locations.find(this,name).stream().findFirst()
            .orElseThrow(()->invalid("Location not found. Include city and country.")):Locations.coordinates(coords);
        return new Point("endpoint",match.name(),"",match.lat(),match.lon(),null,null,0);
    }
    static String osrm(String service,List<Point> points){
        return env("OSRM","https://router.project-osrm.org")+"/"+service+"/v1/driving/"+
            points.stream().map(p->p.lon()+","+p.lat()).collect(Collectors.joining(";"));
    }
    static String radiuses(int count){
        return "&radiuses="+String.join(";",Collections.nCopies(count,"1000"));
    }
    static boolean badSnap(JsonNode waypoints,int index){
        return waypoints.path(index).path("distance").asDouble(0)>1000;
    }
    public Road route(Network net,List<Integer> path){
        var response=get(osrm("route",path.stream().map(net.nodes()::get).toList())+"?overview=full&geometries=geojson"+radiuses(path.size()));
        var route=response.path("routes").path(0);
        if(!route.path("duration").isNumber()||!route.path("distance").isNumber()||route.path("geometry").path("coordinates").size()<2)throw invalid("No driving route found.");
        var geometry=Arrays.asList(json.convertValue(route.path("geometry").path("coordinates"),double[][].class));
        for(int i=0;i<path.size();i++){
            Point requested=net.nodes().get(path.get(i));
            List<double[]> check=geometry;
            if(i==0)check=List.of(geometry.getFirst(),geometry.getFirst());
            if(i==path.size()-1)check=List.of(geometry.getLast(),geometry.getLast());
            if(badSnap(response.path("waypoints"),i)||proximity(requested,check)>1.01)
                throw invalid("A point was more than 1 km from the routed road. Choose a nearby road or a different stop.");
        }
        return new Road(new Leg(route.get("distance").asDouble()/1000,route.get("duration").asDouble()/60),geometry);
    }
    static double proximity(Point p,List<double[]> line){
        double best=Double.POSITIVE_INFINITY,k=Math.cos(Math.toRadians(p.lat()));
        for(int i=1;i<line.size();i++){
            double[] a=line.get(i-1),b=line.get(i);
            double x=(p.lon()-a[0])*k,y=p.lat()-a[1],dx=(b[0]-a[0])*k,dy=b[1]-a[1];
            double t=Math.clamp((x*dx+y*dy)/Math.max(1e-15,dx*dx+dy*dy),0,1);
            best=Math.min(best,111*Math.hypot(x-t*dx,y-t*dy));
        }
        return best;
    }
    public Network network(Request r){
        List<Point> nodes=new ArrayList<>(List.of(geocode(r.from(),r.fromCoords()),geocode(r.to(),r.toCoords())));
        var timing=new LinkedHashMap<String,Long>();
        long started=System.nanoTime();
        Road direct=route(new Network(nodes,null),List.of(0,1));
        if(direct.total().km()<0.01)throw invalid("Choose two distinct points on the road network.");
        timing.put("direct",millis(started));
        started=System.nanoTime();
        var notices=new ArrayList<String>();
        var line=direct.geometry();
        Map<String,Point> unique=new LinkedHashMap<>();
        int width=Integer.parseInt(env("CORRIDOR_METERS","4000"));
        width=Math.clamp(width,100,10000);
        if(corridor!=null){
            for(var p:corridor.approved(line,width,notices))add(unique,p,r);
        }
        int parts=Math.clamp((int)Math.ceil(direct.total().km()/300),1,4);
        if(direct.total().km()>1200)notices.add("Long drive. Discovery samples four sections and may miss stops. Try a shorter leg for more detail.");
        for(int part=0;part<parts;part++){
            try{
                for(Point p:discover(line,part,parts,width,r.interests()))add(unique,p,r);
            }catch(ResponseStatusException e){
                notices.add("OpenStreetMap discovery incomplete. "+e.getReason());break;
            }
        }
        record Nearby(Point point,double distance){}
        int radius=width;
        unique.values().stream().map(p->new Nearby(p,proximity(p,line))).filter(v->v.distance<=radius/1000.0)
            .sorted(Comparator.comparingDouble(v->v.distance+(r.interests().contains(v.point.category())?0:5)))
            .limit(8).map(Nearby::point).forEach(nodes::add);
        timing.put("discovery",millis(started));
        started=System.nanoTime();
        if(nodes.size()==2)return new Network(nodes,new Leg[2][2],notices,timing);
        JsonNode table;
        try{table=get(osrm("table",nodes)+"?annotations=distance,duration"+radiuses(nodes.size()));}
        catch(ResponseStatusException e){
            notices.add("Detour estimates unavailable. "+e.getReason());
            return new Network(nodes.subList(0,2),new Leg[2][2],notices,timing);
        }
        if(!table.has("distances"))throw invalid("Routing matrix unavailable.");
        Leg[][] matrix=new Leg[nodes.size()][nodes.size()];
        for(int i=0;i<nodes.size();i++)for(int j=0;j<nodes.size();j++){
            if(badSnap(table.path("sources"),i)||badSnap(table.path("destinations"),j))continue;
            var duration=table.path("durations").path(i).path(j);
            var distance=table.path("distances").path(i).path(j);
            if(duration.isNumber()&&distance.isNumber())matrix[i][j]=new Leg(distance.asDouble()/1000,duration.asDouble()/60);
        }
        timing.put("matrix",millis(started));
        return new Network(nodes,matrix,notices,timing);
    }
    static void add(Map<String,Point> unique,Point p,Request r){
        if(!r.exclude().contains(p.id())&&(!r.accessible()||"yes".equals(p.access())))
            unique.putIfAbsent(p.name().strip().toLowerCase(Locale.ROOT)+":"+Math.round(p.lat()*1000)+":"+Math.round(p.lon()*1000),p);
    }
    List<Point> discover(List<double[]> line,int part,int parts,int width,List<String> interests){
        StringJoiner coords=new StringJoiner(",");
        int steps=Math.min(60,line.size()-1);
        for(int i=0;i<=steps;i++){
            double[] xy=line.get((int)((long)(part*steps+i)*(line.size()-1)/(parts*steps)));
            coords.add(xy[1]+","+xy[0]);
        }
        String query="[out:json][timeout:12];node(around:"+width+","+coords+")[name][~\"^(tourism|natural|historic|amenity|leisure|waterway|highway)$\"~\"^(viewpoint|museum|attraction|picnic_site|camp_site|hotel|hostel|waterfall|peak|beach|monument|castle|ruins|memorial|place_of_worship|park|nature_reserve|zoo|theme_park|cafe|restaurant|fast_food|fuel|charging_station|pharmacy|hospital|parking|toilets|rest_area)$\"];out 350;";
        JsonNode data=get(env("OVERPASS","https://overpass-api.de/api/interpreter")+"?data="+encode(query));
        if(!data.has("elements")||data.has("remark"))throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"POI query timed out. Try a shorter leg.");
        List<Point> result=new ArrayList<>();
        for(var n:data.get("elements")){
            var t=n.path("tags");
            String kind="";
            for(String field:List.of("waterway","natural","historic","tourism","leisure","amenity","highway")){
                if(t.has(field)){kind=t.get(field).asText();break;}
            }
            String category=switch(kind){
                case "museum","attraction","castle","monument","memorial","ruins"->"Heritage";
                case "place_of_worship"->"Worship";
                case "waterfall"->"Waterfalls";
                case "peak"->"Mountains";
                case "beach"->"Beaches";
                case "viewpoint"->"Scenic";
                case "park","picnic_site"->"Nature";
                case "zoo","nature_reserve"->"Wildlife";
                case "theme_park"->"Adventure";
                case "hotel","hostel","camp_site"->"Accommodation";
                case "cafe","restaurant","fast_food"->"Food";
                default->kind;
            };
            if(interests.contains("Vegetarian") && kind.equals("restaurant")
                && Set.of("yes","only").contains(t.path("diet:vegetarian").asText()))category="Vegetarian";
            if(interests.contains("Indoor") && kind.equals("museum"))category="Indoor";
            if(interests.contains("Family") && Set.of("zoo","theme_park").contains(kind))category="Family";
            if(n.has("lat")&&n.has("lon")&&t.has("name"))result.add(new Point(n.get("id").asText(),t.get("name").asText(),category,n.get("lat").asDouble(),n.get("lon").asDouble(),
                t.path("opening_hours").asText(null),t.path("wheelchair").asText(null),0));
        }
        return result;
    }
}
