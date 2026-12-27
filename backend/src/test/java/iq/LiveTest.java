package iq;

import iq.optimization.Live;
import iq.optimization.Planner;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import java.time.Instant;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class LiveTest {
    @Test @EnabledIfEnvironmentVariable(named="LIVE_SMOKE",matches="true")
    void driving(){
        var planner=new Planner(null,new Live(new ObjectMapper()));
        var result=planner.plan(new Planner.Request("Tirupati, India","Bengaluru, India",false,120,1000,80,3,Instant.now(),null,List.of("Nature","Food","Heritage"),null,List.of(),0,false,30));
        assertTrue(result.options().getFirst().road().total().km()>0);
        assertFalse(result.candidates().isEmpty());
    }
}
