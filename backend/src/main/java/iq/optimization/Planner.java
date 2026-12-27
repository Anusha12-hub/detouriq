package iq.optimization;

import jakarta.validation.constraints.*;
import java.util.*;
import java.time.Instant;
import java.math.BigDecimal;
import static java.lang.Math.*;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
public class Planner {
    public record Request(@NotBlank @Size(max=100) String from, @NotBlank @Size(max=100) String to,
        boolean demo, @Min(0) @Max(1440) int minutes, @Min(0) @Max(10000000) int budget,
        @Min(0) @Max(2000) int km, @Min(0) @Max(5) int limit,
        @NotNull Instant departure, Instant deadline, @NotNull @Size(max=25) List<@NotBlank @Size(max=50) String> interests,
        @Size(max=5) List<@NotBlank @Size(max=50) String> order, @NotNull @Size(max=50) List<@NotBlank @Size(max=50) String> exclude,
        @Min(0) @Max(1440) int delay, boolean accessible, @Min(1) @Max(240) int visit,
        @Size(max=64) String fromCoords,@Size(max=64) String toCoords,
        @Size(max=5) List<@NotBlank @Size(max=50) String> locked) {
        public Request {locked=locked==null?List.of():locked;}
        public Request(String from,String to,boolean demo,int minutes,int budget,int km,int limit,Instant departure,
                Instant deadline,List<String> interests,List<String> order,List<String> exclude,int delay,boolean accessible,int visit){
            this(from,to,demo,minutes,budget,km,limit,departure,deadline,interests,order,exclude,delay,accessible,visit,null,null,List.of());
        }
    }
    public record Point(String id,String name,String category,double lat,double lon,String hours,String access,int allowance) {
        public double[] xy(){return new double[]{lon,lat};}
    }
    public record Leg(double km,double minutes) {}
    public record Road(Leg total,List<double[]> geometry) {}
    public record Network(List<Point> nodes,Leg[][] matrix,List<String> notices,Map<String,Long> elapsedMs) {
        public Network(List<Point> nodes,Leg[][] matrix){this(nodes,matrix,List.of(),Map.of());}
    }
    public interface Provider {
        Network network(Request request);
        Road route(Network network,List<Integer> path);
    }
    public record Pick(Point place,int score,int extra,double distance,boolean matches) {}
    public record Option(String title,List<Point> stops,Road road,int duration,int extra,double distance,BigDecimal cost,Instant arrival) {}
    public record Result(Request request,Instant calculated,List<Pick> candidates,List<Option> options,List<String> notices,Map<String,Long> elapsedMs) {}
    static long millis(long since){return (System.nanoTime()-since)/1000000;}
    private final Demo demo;
    private final Live live;
    public Planner(Demo demo,Live live){this.demo=demo;this.live=live;}
    public static ResponseStatusException invalid(String message){return new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,message);}
    public static int score(boolean match,int extra,int minutes){
        return (int)round(30*(match?1:0)+25*max(0,1-extra/(double)max(1,minutes))+22.5);
    }
    public Result plan(Request r){
        if(r.from.strip().equalsIgnoreCase(r.to.strip())&&Objects.equals(r.fromCoords,r.toCoords))throw invalid("Choose different start and end points.");
        if(r.deadline!=null&&!r.deadline.isAfter(r.departure))throw invalid("Arrival must be after departure.");
        Provider provider=r.demo?demo:live;
        Network net=provider.network(r);
        Road direct=provider.route(net,List.of(0,1));
        var timing=new LinkedHashMap<>(net.elapsedMs());
        long start=System.nanoTime();
        Search search=new Search(r,net,direct);
        List<Pick> picks=new ArrayList<>();
        for(int i=2;i<net.nodes.size();i++){
            Point p=net.nodes.get(i);
            Option single=search.evaluate("",List.of(i),search.sum(List.of(i)));
            if(!search.feasible(single))continue;
            boolean match=r.interests.isEmpty()||r.interests.contains(p.category);
            int value=score(match,single.extra,r.minutes);
            picks.add(new Pick(p,value,single.extra,single.distance,match));
            search.values.put(i,value);
        }
        picks.sort(Comparator.comparingInt(Pick::score).reversed());
        List<Option> options=new ArrayList<>();
        Option base=search.evaluate("Direct",List.of(),direct);
        if(base==null||base.arrival.isAfter(search.deadline()))throw invalid("Even the direct drive misses your deadline.");
        options.add(base);
        if(r.order!=null){
            List<Integer> manual=r.order.stream().map(id->search.values.keySet().stream()
                .filter(i->net.nodes.get(i).id.equals(id)).findFirst().orElseThrow(()->invalid("A selected stop is unavailable."))).toList();
            if(new HashSet<>(manual).size()!=manual.size()||manual.size()>r.limit)throw invalid("Check stop count or duplicate stops.");
            search.best.put("Custom",manual);
        }else search.explore(List.of());
        timing.put("optimization",millis(start));
        start=System.nanoTime();
        List<String> notices=new ArrayList<>(net.notices());
        Map<List<Integer>,Road> verifiedRoads=new HashMap<>();
        for(var entry:search.best.entrySet()){
            var via=entry.getValue();
            if(via.isEmpty())continue;
            Option verified;
            try{
                Road finalRoad=verifiedRoads.computeIfAbsent(via,k->provider.route(net,path(k)));
                verified=search.evaluate(entry.getKey(),via,finalRoad);
            }catch(ResponseStatusException e){
                if(r.order!=null)throw e;
                notices.add("Skipped "+entry.getKey()+". "+e.getReason());
                continue;
            }
            if(!search.feasible(verified)||!search.containsLocks(via)){
                if(r.order!=null)throw invalid("This order exceeds your time, distance or budget. Remove a stop or increase the limits.");
                continue;
            }
            options.add(verified);
        }
        if(!r.locked.isEmpty()&&options.size()==1)throw invalid("Cannot include all locked stops. Unlock a stop or adjust your limits.");
        timing.put("verification",millis(start));
        return new Result(r,Instant.now(),picks,options,notices,timing);
    }
    static List<Integer> path(List<Integer> via){
        List<Integer> ids=new ArrayList<>(List.of(0)); ids.addAll(via);ids.add(1);return ids;
    }
    static class Search {
        final Request r;
        final Network net;
        final Road direct;
        final Map<Integer,Integer> values=new TreeMap<>();
        final Map<String,List<Integer>> best=new LinkedHashMap<>();
        final Map<String,Double> utilities=new HashMap<>();
        Search(Request r,Network net,Road direct){this.r=r;this.net=net;this.direct=direct;}
        Instant deadline(){return r.deadline==null?Instant.MAX:r.deadline;}
        Road sum(List<Integer> via){
            double km=0,min=0;
            var ids=path(via);
            for(int i=1;i<ids.size();i++){
                Leg leg=net.matrix[ids.get(i-1)][ids.get(i)];
                if(leg==null)return null;
                km+=leg.km;min+=leg.minutes;
            }
            return new Road(new Leg(km,min),List.of());
        }
        Option evaluate(String title,List<Integer> via,Road road){
            if(road==null)return null;
            var stops=via.stream().map(net.nodes::get).toList();
            int duration=(int)ceil(road.total.minutes)+r.visit*via.size()+r.delay;
            double delta=max(0,road.total.km-direct.total.km);
            long rupees=(long)ceil(delta*8)+stops.stream().mapToInt(Point::allowance).sum();
            return new Option(title,stops,road,duration,max(0,duration-(int)ceil(direct.total.minutes)-r.delay),
                delta,BigDecimal.valueOf(rupees),r.departure.plusSeconds(duration*60L));
        }
        boolean feasible(Option o){
            return o!=null&&o.extra<=r.minutes&&o.distance<=r.km&&o.cost.compareTo(BigDecimal.valueOf(r.budget))<=0&&!o.arrival.isAfter(deadline());
        }
        void consider(String title,List<Integer> via,double utility){
            if(utility>utilities.getOrDefault(title,Double.NEGATIVE_INFINITY)){
                best.put(title,via);utilities.put(title,utility);
            }
        }
        boolean containsLocks(List<Integer> via){
            if(r.locked.isEmpty())return true;
            return via.stream().map(i->net.nodes.get(i).id).toList().containsAll(r.locked);
        }
        void explore(List<Integer> via){
            if(!via.isEmpty()){
                Option o=evaluate("",via,sum(via));
                if(feasible(o)&&containsLocks(via)){
                    double total=via.stream().mapToInt(values::get).sum();
                    consider("Balanced",via,total-o.extra*.45-o.cost.doubleValue()*.02);
                    consider("Experience",via,total-o.extra*.001);
                    consider("Lowest cost stop",via,-o.cost.doubleValue()-o.extra*.0001);
                }
            }
            if(via.size()<r.limit)for(int i:values.keySet())if(!via.contains(i)){
                List<Integer> next=new ArrayList<>(via);next.add(i);explore(next);
            }
        }
    }
}
