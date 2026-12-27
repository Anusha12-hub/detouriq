package iq;

import iq.optimization.Planner;
import iq.optimization.Planner.*;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
class JourneyTools {
    private final Api api;
    JourneyTools(Api api){this.api=api;}

    private Result preview(HttpSession session, Instant calculated){
        if(session.getAttribute("preview") instanceof Result p && p.calculated().equals(calculated))return p;
        throw Planner.invalid("Discover your route again to refresh this preview.");
    }

    record More(Instant calculated,@NotBlank @Size(max=50) String category,@Min(0) int minutes,@Min(0) int budget,@Min(0) int km){}
    @PostMapping("/routes/more")
    Result more(@Valid @RequestBody More query,HttpSession s){
        Result p=preview(s,query.calculated);
        Request r=p.request();
        if(r.demo() || !r.locked().isEmpty())throw Planner.invalid("Use a live route without locked stops to explore alternatives.");
        var exclude=new HashSet<>(r.exclude());
        p.candidates().forEach(c->exclude.add(c.place().id()));
        return api.planner.plan(new Request(r.from(),r.to(),false,Math.min(r.minutes(),query.minutes),
            Math.min(r.budget(),query.budget),Math.min(r.km(),query.km),Math.min(1,r.limit()),
            r.departure(),r.deadline(),query.category.equals("Any")?List.of():List.of(query.category),
            null,List.copyOf(exclude),r.delay(),r.accessible(),r.visit(),r.fromCoords(),r.toCoords(),List.of()));
    }

    record Favourite(String id,String name){}
    record Mark(Instant calculated,String id){}
    @GetMapping("/favourites")
    List<Favourite> favourites(HttpSession s){
        return api.db.query("select place,name from favourites where owner=? order by name",
            (rs,i)->new Favourite(rs.getString(1),rs.getString(2)),api.user(s).id());
    }
    @PostMapping("/favourites")
    void mark(@RequestBody Mark m,HttpSession s){
        Result p=preview(s,m.calculated);
        Point place=p.candidates().stream().map(Pick::place).filter(x->x.id().equals(m.id)).findFirst()
            .orElseThrow(()->Planner.invalid("Select a recommended place."));
        api.db.update("insert into favourites(owner,place,name) values(?,?,?)",api.user(s).id(),m.id,
            (p.request().demo()?"Simulation · ":"")+place.name());
    }
    @DeleteMapping("/favourites/{id}")
    void remove(@PathVariable String id,HttpSession s){
        api.db.update("delete from favourites where owner=? and place=?",api.user(s).id(),id);
    }

    record Publish(Instant calculated,String title,boolean confirmed){}
    record Key(@NotNull UUID token){}
    @PostMapping("/shares")
    Key publish(@RequestBody Publish body,HttpSession s){
        if(!body.confirmed)throw Planner.invalid("Confirm sharing first.");
        Result p=preview(s,body.calculated);
        Option o=p.options().stream().filter(x->x.title().equals(body.title)).findFirst()
            .orElseThrow(()->Planner.invalid("Choose a route."));
        UUID token=UUID.randomUUID();
        var snapshot=Map.of("from",p.request().from(),"to",p.request().to(),"demo",p.request().demo(),
            "duration",o.duration(),"distance",o.road().total().km(),"cost",o.cost(),
            "stops",o.stops().stream().map(Point::name).toList());
        api.db.update("insert into public_shares(token,owner,snapshot) values(?,?,?)",token,api.user(s).id(),api.write(snapshot));
        return new Key(token);
    }
    @PostMapping(value="/shared",produces="application/json")
    String read(@Valid @RequestBody Key key){
        return api.db.query("select snapshot from public_shares where token=?",(rs,i)->rs.getString(1),key.token)
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Link unavailable or revoked."));
    }
    @GetMapping("/shares")
    List<?> links(HttpSession s){
        return api.db.query("select token,snapshot from public_shares where owner=? order by created desc",
            (rs,i)->Map.of("token",rs.getString(1),"snapshot",rs.getString(2)),api.user(s).id());
    }
    @PostMapping("/shares/revoke")
    void revoke(@Valid @RequestBody Key key,HttpSession s){
        api.db.update("delete from public_shares where owner=? and token=?",api.user(s).id(),key.token);
    }
}
