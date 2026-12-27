package iq.optimization;

import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static iq.optimization.Planner.*;

class GeographyTest {
    static final ObjectMapper JSON=new ObjectMapper();
    // Synthetic provider payloads. Coordinates identify fixtures, never production defaults.
    static class Fixture extends Live {
        final String start,end;
        final double a,b,c,d;
        int segments,via;
        boolean fail;
        Fixture(String start,String end,double a,double b,double c,double d){
            super(JSON);this.start=start;this.end=end;this.a=a;this.b=b;this.c=c;this.d=d;
        }
        @Override JsonNode get(String url){
            String decoded=URLDecoder.decode(url,StandardCharsets.UTF_8);
            if(decoded.contains("/search?")){
                boolean first=decoded.endsWith("q="+start);
                if(!first&&!decoded.endsWith("q="+end))return JSON.createArrayNode();
                return JSON.valueToTree(List.of(Map.of("lat",first?a:c,"lon",first?b:d,"display_name",first?start:end)));
            }
            if(decoded.contains("interpreter")){
                segments++;
                if(fail)throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"fixture outage");
                var point=Map.of("id",42,"lat",(a+c)/2,"lon",(b+d)/2,"tags",Map.of("name","Local falls","waterway","waterfall"));
                return JSON.valueToTree(Map.of("elements",List.of(point,point,Map.of("id",99,"lat",0,"lon",0,"tags",Map.of("name","Far away","tourism","museum")))));
            }
            if(decoded.contains("/table/")){
                assertTrue(decoded.contains("/driving/"+b+","+a+";"+d+","+c+";"));
                return JSON.valueToTree(Map.of("durations",new int[][]{{0,24000,12300},{24000,0,12300},{12300,12300,0}},
                    "distances",new int[][]{{0,501000,251000},{501000,0,251000},{251000,251000,0}}));
            }
            assertTrue(decoded.contains("/driving/"+b+","+a+";"));
            assertTrue(decoded.contains(";"+d+","+c+"?"));
            boolean extra=decoded.contains(";"+(b+d)/2+","+(a+c)/2+";");
            if(extra)via++;
            return JSON.valueToTree(Map.of("routes",List.of(Map.of("geometry",Map.of("coordinates",List.of(List.of(b,a),List.of((b+d)/2,(a+c)/2),List.of(d,c))),
                "distance",extra?502000:501000,"duration",extra?24600:24000))));
        }
        Result run(String interest){
            return new Planner(null,this).plan(new Request(start,end,false,120,1000,80,3,Instant.EPOCH,null,List.of(interest),null,List.of(),0,false,30));
        }
    }
    @ParameterizedTest
    @CsvSource({
        "Chennai,Pondicherry,13.08,80.27,11.94,79.81",
        "Bengaluru,Mysuru,12.97,77.59,12.30,76.64",
        "Hyderabad,Vijayawada,17.38,78.48,16.51,80.65",
        "Chittoor,Chennai,13.21,79.10,13.08,80.27",
        "Tirupati,Bengaluru,13.63,79.42,12.97,77.59",
        "Kochi,Munnar,9.93,76.27,10.09,77.06",
        "Coimbatore,Ooty,11.02,76.96,11.41,76.69",
        "Visakhapatnam,Araku Valley,17.69,83.22,18.33,82.87",
        "Madurai,Rameswaram,9.93,78.12,9.29,79.31",
        "Mumbai,Pune,19.08,72.88,18.52,73.86",
        "Delhi,Jaipur,28.61,77.21,26.91,75.79",
        "Ahmedabad,Vadodara,23.02,72.57,22.31,73.18",
        "Chandigarh,Shimla,30.73,76.78,31.10,77.17",
        "Kolkata,Digha,22.57,88.36,21.63,87.51",
        "Paris,Lyon,48.86,2.35,45.76,4.84",
        "London,Oxford,51.51,-0.13,51.75,-1.26",
        "New York,Philadelphia,40.71,-74.01,39.95,-75.17",
        "Dubai,Abu Dhabi,25.20,55.27,24.45,54.38",
        "Quito,Otavalo,-0.18,-78.47,0.23,-78.26"
    })
    void arbitraryLocations(String from,String to,double a,double b,double c,double d){
        Fixture f=new Fixture(from,to,a,b,c,d);
        var result=f.run("Waterfalls");
        assertEquals(2,f.segments);
        assertTrue(f.via>0);
        assertEquals(1,result.candidates().size());
        assertEquals(501,result.options().getFirst().road().total().km());
        assertEquals(400,result.options().getFirst().duration());
        var best=result.options().get(1);
        assertEquals(40,best.extra());
        assertEquals(440,best.duration());
        assertEquals("42",best.stops().getFirst().id());
        assertEquals(8,best.cost().intValue());
        assertTrue(result.candidates().getFirst().score()>f.run("Food").candidates().getFirst().score());
    }
    @Test void distantSnapRejected(){
        var bad=new Fixture("A","B",1,2,3,4){
            @Override JsonNode get(String url){
                return JSON.valueToTree(Map.of("routes",List.of(Map.of("duration",100,"distance",400,"geometry",
                    Map.of("coordinates",List.of(List.of(2,2),List.of(4,3)))))));
            }
        };
        assertThrows(ResponseStatusException.class,()->bad.route(new Network(List.of(
            new Point("a","A","",1,2,null,null,0),new Point("b","B","",3,4,null,null,0)),null),List.of(0,1)));
    }
    @Test void outageKeepsRealDirectRoute(){
        Fixture f=new Fixture("London","Oxford",51.51,-0.13,51.75,-1.26);
        f.fail=true;
        var result=f.run("Food");
        assertFalse(result.request().demo());
        assertEquals(1,result.options().size());
        assertFalse(result.notices().isEmpty());
    }
    @Test void coordinatesAndEmptyResults(){
        Fixture f=new Fixture("A","B",1,2,3,4);
        assertTrue(Locations.find(f,"Nowhere").isEmpty());
        assertThrows(ResponseStatusException.class,()->Locations.find(f,"95, 77"));
        assertEquals(-73.91,Locations.find(f,"40.7, -73.91").getFirst().lon());
    }
}
