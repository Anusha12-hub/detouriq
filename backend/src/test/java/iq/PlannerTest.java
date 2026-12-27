package iq;

import iq.optimization.*;
import static iq.optimization.Planner.*;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.time.Instant;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PlannerTest {
    final Live live=mock(Live.class);
    final Planner planner=new Planner(new Demo(),live);
    Request request(int min,int budget,List<String> order){
        return new Request("Tirupati","Bengaluru",true,min,budget,80,3,Instant.EPOCH,null,List.of("Nature","Food","Heritage"),order,List.of(),0,false,30);
    }
    @Test void mustKeepLockedStop(){
        for(int budget:new int[]{0,1000}){
            var r=new Request("Tirupati","Bengaluru",true,120,budget,80,3,Instant.EPOCH,null,List.of("Food"),null,List.of(),0,false,30,null,null,List.of("demo6"));
            if(budget==0)assertThrows(org.springframework.web.server.ResponseStatusException.class,()->planner.plan(r));
            else for(var o:planner.plan(r).options().subList(1,4))assertTrue(o.stops().stream().anyMatch(p->p.id().equals("demo6")));
        }
    }
    @Test void scores(){
        assertTrue(score(true,0,120)>score(false,0,120));
        assertTrue(score(true,0,120)>score(true,120,120));
        assertEquals(23,score(false,50,0));
    }
    @Test void constrained(){
        var r=planner.plan(request(120,1000,null));
        assertEquals(300,r.options().getFirst().duration());
        assertTrue(r.options().get(1).stops().size()>=2);
        for(var o:r.options()){
            assertTrue(o.extra()<=120);
            assertTrue(o.cost().intValue()<=1000);
            assertEquals(o.duration()*60L,o.arrival().getEpochSecond());
        }
        verifyNoInteractions(live);
    }
    @Test void insufficient(){
        assertEquals(1,planner.plan(request(120,0,null)).options().size());
        assertEquals(1,planner.plan(request(10,1000,null)).options().size());
    }
    @Test void backtrack(){
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
            ()->planner.plan(request(120,1000,List.of("demo6","demo2"))));
    }
    @Test void deadlinesAndAccess(){
        for(int minutes:new int[]{299,300,350,450}){
            var request=new Request("Tirupati","Bengaluru",true,120,1000,80,3,Instant.EPOCH,Instant.EPOCH.plusSeconds(60L*minutes),List.of(),null,List.of(),0,false,30);
            if(minutes<300)assertThrows(org.springframework.web.server.ResponseStatusException.class,()->planner.plan(request));
            else for(var option:planner.plan(request).options())assertTrue(option.duration()<=minutes);
        }
        assertTrue(planner.plan(new Request("Tirupati","Bengaluru",true,120,1000,80,3,Instant.EPOCH,null,List.of(),null,List.of(),0,true,30)).candidates().isEmpty());
    }
    @Test void exactBoundary(){
        assertEquals(2,planner.plan(request(40,184,List.of("demo2"))).options().size());
        assertThrows(org.springframework.web.server.ResponseStatusException.class,()->planner.plan(request(39,184,List.of("demo2"))));
        assertThrows(org.springframework.web.server.ResponseStatusException.class,()->planner.plan(request(40,183,List.of("demo2"))));
    }
}
