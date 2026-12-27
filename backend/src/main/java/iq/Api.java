package iq;

import iq.optimization.Planner;
import iq.optimization.Planner.*;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import java.math.BigDecimal;
import java.io.IOException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import com.fasterxml.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/v1")
public class Api {
    @org.springframework.beans.factory.annotation.Value("${app.demo:true}")
    boolean demoEnabled;
    final JdbcTemplate db;
    final BCryptPasswordEncoder encoder;
    final Planner planner;
    final ObjectMapper json;
    public Api(JdbcTemplate db,BCryptPasswordEncoder encoder,Planner planner,ObjectMapper json){
        this.db=db;this.encoder=encoder;this.planner=planner;this.json=json;
    }
    record Login(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(min=10,max=72) String password){}
    record User(UUID id,String email,String role){}
    User user(HttpSession s){
        if(!(s.getAttribute("user") instanceof User u))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return u;
    }
    @GetMapping("/me") Object me(HttpSession s){return Map.of("account",Optional.ofNullable(s.getAttribute("user")));}
    @PostMapping({"/auth/register","/auth/login"})
    User login(@RequestBody @Valid Login l,HttpServletRequest req){
        String email=l.email.toLowerCase(Locale.ROOT);
        if(l.password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)throw Planner.invalid("Use at most 72 UTF-8 bytes.");
        if(req.getRequestURI().endsWith("register")){
            try{db.update("insert into users(id,email,hash) values(?,?,?)",UUID.randomUUID(),email,encoder.encode(l.password));}
            catch(DuplicateKeyException e){throw new ResponseStatusException(HttpStatus.CONFLICT,"Email already registered.");}
        }
        var u=db.query("select * from users where email=?",(rs,i)->encoder.matches(l.password,rs.getString("hash"))?
            new User(rs.getObject("id",UUID.class),email,rs.getString("role")):null,email);
        if(u.isEmpty()||u.getFirst()==null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Check email and password.");
        var s=req.getSession();req.changeSessionId();s.setAttribute("user",u.getFirst());return u.getFirst();
    }
    @PostMapping("/auth/logout") void logout(HttpSession s){s.invalidate();}
    @PostMapping("/routes/discover") Result discover(@RequestBody @Valid Request request,HttpSession s){
        if(request.demo()&&!demoEnabled)throw Planner.invalid("Simulation is disabled here. Choose a live journey.");
        var result=planner.plan(request);s.setAttribute("preview",result);return result;
    }
    record Save(String title,java.time.Instant calculated){}
    record Plan(Request request,Option direct,Option option){}
    record Event(Point place,boolean visited){}
    record Trip(UUID id,Plan plan,String state,int revision,List<Event> history){}
    String write(Object v){
        try{return json.writeValueAsString(v);}catch(IOException e){throw new IllegalStateException(e);}
    }
    RowMapper<Trip> mapper(){return (rs,i)->{
        try{return new Trip(rs.getObject("id",UUID.class),json.readValue(rs.getString("plan"),Plan.class),rs.getString("state"),
            rs.getInt("revision"),Arrays.asList(json.readValue(rs.getString("history"),Event[].class)));}
        catch(IOException e){throw new IllegalStateException(e);}
    };}
    @GetMapping("/journeys") List<Trip> all(HttpSession s){
        return db.query("select * from journeys where owner=? order by created desc",mapper(),user(s).id);
    }
    @GetMapping("/journeys/{id}") Trip trip(@PathVariable UUID id,HttpSession s){
        return db.query("select * from journeys where owner=? and id=?",mapper(),user(s).id,id).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
    @PostMapping("/journeys") Trip save(@RequestBody Save save,HttpSession s){
        if(!(s.getAttribute("preview") instanceof Result p)||!p.calculated().equals(save.calculated))throw Planner.invalid("Refresh your route preview.");
        Option choice=p.options().stream().filter(o->o.title().equals(save.title)).findFirst().orElseThrow(()->Planner.invalid("Choose an itinerary."));
        if(!choice.stops().stream().map(Point::id).toList().containsAll(p.request().locked()))throw Planner.invalid("Unlock stops to save the direct drive.");
        UUID id=UUID.randomUUID();
        db.update("insert into journeys(id,owner,plan,history,initial_budget) values(?,?,?,?,?)",id,user(s).id,write(new Plan(p.request(),p.options().getFirst(),choice)),"[]",p.request().budget());
        return trip(id,s);
    }
    record Change(int revision,@Min(0) @Max(1440) int delay,@Min(0) @Max(10000000) int remainingBudget){}
    @PostMapping("/journeys/{id}/{action:start|complete|visit|skip|replan}")
    Trip change(@PathVariable UUID id,@PathVariable String action,@RequestBody @Valid Change c,HttpSession s){
        Trip t=trip(id,s);
        String state=t.state;
        Plan plan=t.plan;
        List<Event> history=new ArrayList<>(t.history);
        var done=history.stream().map(e->e.place.id()).toList();
        var remaining=plan.option.stops().stream().filter(p->!done.contains(p.id())).toList();
        if(state.equals("SAVED")&&action.equals("start"))state="ACTIVE";
        else if(state.equals("ACTIVE")){
            switch(action){
                case "visit","skip"->{
                    if(remaining.isEmpty())throw Planner.invalid("No remaining stops.");
                    history.add(new Event(remaining.getFirst(),action.equals("visit")));
                }
                case "complete"->{if(!remaining.isEmpty())throw Planner.invalid("Visit or skip the remaining stops first.");state="COMPLETE";}
                case "replan"->{
                    var r=plan.request;
                    var last=history.stream().filter(Event::visited).reduce((a,b)->b);
                    String from=last.map(e->r.demo()?e.place.name():e.place.lat()+","+e.place.lon()).orElse(r.from());
                    long newVisits=history.stream().filter(e->e.visited&&!r.exclude().contains(e.place.id())).count();
                    var spent=db.queryForObject("select coalesce(sum(amount),0) from expenses where journey=?",BigDecimal.class,id);
                    int original=db.queryForObject("select initial_budget from journeys where id=?",Integer.class,id);
                    int funds=BigDecimal.valueOf(original<0?r.budget():original).subtract(spent).max(BigDecimal.ZERO).intValue();
                    var request=new Request(from,r.to(),r.demo(),Math.max(0,r.minutes()-c.delay),Math.min(funds,c.remainingBudget),r.km(),
                        Math.max(0,r.limit()-(int)newVisits),java.time.Instant.now(),r.deadline(),
                        r.interests(),null,done,c.delay,r.accessible(),r.visit(),last.isPresent()?null:r.fromCoords(),r.toCoords(),r.locked().stream().filter(idToKeep->!done.contains(idToKeep)).toList());
                    var result=planner.plan(request);
                    plan=new Plan(request,result.options().getFirst(),result.options().get(Math.min(1,result.options().size()-1)));
                }
                default->throw Planner.invalid("Already started.");
            }
        }else throw Planner.invalid("Invalid journey state.");
        if(db.update("update journeys set state=?,plan=?,history=?,revision=revision+1 where id=? and owner=? and revision=?",
            state,write(plan),write(history),id,user(s).id,c.revision)!=1)throw new ResponseStatusException(HttpStatus.CONFLICT,"Reload the updated journey.");
        return trip(id,s);
    }
    @DeleteMapping("/journeys/{id}") void delete(@PathVariable UUID id,HttpSession s){
        db.update("delete from journeys where id=? and owner=?",id,user(s).id);
    }
    record Expense(@NotBlank @Size(max=100) String label,@NotNull @Positive @Digits(integer=10,fraction=2) BigDecimal amount){}
    @PostMapping("/journeys/{id}/expenses") void add(@PathVariable UUID id,@RequestBody @Valid Expense e,HttpSession s){
        trip(id,s);db.update("insert into expenses(id,journey,label,amount) values(?,?,?,?)",UUID.randomUUID(),id,e.label,e.amount);
    }
    @GetMapping("/journeys/{id}/expenses") List<Expense> expenses(@PathVariable UUID id,HttpSession s){
        trip(id,s);return db.query("select * from expenses where journey=? order by created",(rs,i)->new Expense(rs.getString("label"),rs.getBigDecimal("amount")),id);
    }
    record Gem(@NotBlank @Size(max=100) String name,@NotNull @Min(-90) @Max(90) Double lat,@NotNull @Min(-180) @Max(180) Double lon,@NotBlank @Size(max=1200) String story){}
    record Place(UUID id,Gem gem,String status){}
    @PostMapping("/places/submissions") void submit(@RequestBody @Valid Gem g,HttpSession s){
        db.update("insert into places(id,author,name,lat,lon,story) values(?,?,?,?,?,?)",UUID.randomUUID(),user(s).id,g.name,g.lat,g.lon,g.story);
    }
    boolean moderator(HttpSession s){
        return s.getAttribute("user") instanceof User u && Boolean.TRUE.equals(db.queryForObject(
            "select exists(select 1 from users where id=? and role in ('MODERATOR','ADMIN'))",Boolean.class,u.id));
    }
    @GetMapping("/places") List<Place> places(HttpSession s){
        boolean mod=moderator(s);
        return db.query("select * from places where status='APPROVED' or ?=true order by case when status='PENDING' then 0 else 1 end,name limit 100",(rs,i)->
            new Place(rs.getObject("id",UUID.class),new Gem(rs.getString("name"),rs.getDouble("lat"),rs.getDouble("lon"),rs.getString("story")),rs.getString("status")),mod);
    }
    @PostMapping("/places/{id}/{status:APPROVED|REJECTED}") void moderate(@PathVariable UUID id,@PathVariable String status,HttpSession s){
        if(!moderator(s))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if(db.update("update places set status=? where id=?",status,id)==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
