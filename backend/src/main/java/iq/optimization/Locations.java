package iq.optimization;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import static iq.optimization.Live.*;

@RestController
@RequestMapping("/api/v1/locations")
public class Locations {
    private final Live live;
    public Locations(Live live){this.live=live;}
    public record Query(@NotBlank @Size(max=150) String query){}
    public record Match(String name,String city,String state,String country,String type,double lat,double lon){}
    static final Pattern PAIR=Pattern.compile("([+-]?\\d{1,3}(?:\\.\\d+)?)\\s*,\\s*([+-]?\\d{1,3}(?:\\.\\d+)?)");
    static Match coordinates(String value){
        var m=PAIR.matcher(value.strip());
        if(!m.matches())throw Planner.invalid("Enter latitude, longitude in decimal degrees.");
        double lat=Double.parseDouble(m.group(1)),lon=Double.parseDouble(m.group(2));
        if(Math.abs(lat)>90||Math.abs(lon)>180)throw Planner.invalid("Latitude must be within ±90 and longitude within ±180.");
        return new Match(value,"","","","coordinates",lat,lon);
    }
    static List<Match> find(Live client,String text){
        String name=text.strip();
        if(PAIR.matcher(name).matches()||name.matches("[-+0-9., ]+,.+"))return List.of(coordinates(name));
        var rows=client.get(env("GEOCODER","https://nominatim.openstreetmap.org")+"/search?format=jsonv2&addressdetails=1&limit=8&q="+encode(name));
        if(!rows.isArray())throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Invalid location response.");
        Map<String,Match> matches=new LinkedHashMap<>();
        for(JsonNode row:rows){
            var address=row.path("address");
            String city="";
            for(String field:List.of("city","town","village","city_district","state_district","county","district")){
                if(address.hasNonNull(field)){city=address.get(field).asText();break;}
            }
            double lat=row.path("lat").asDouble(Double.NaN),lon=row.path("lon").asDouble(Double.NaN);
            if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))continue;
            String title=row.path("display_name").asText(row.path("name").asText(name));
            matches.putIfAbsent(lat+","+lon,new Match(title,city,address.path("state").asText(),address.path("country").asText(),
                row.path("addresstype").asText(row.path("type").asText("place")),lat,lon));
        }
        return List.copyOf(matches.values());
    }
    @PostMapping("/search")
    public List<Match> search(@Valid @RequestBody Query query){return find(live,query.query());}
}
