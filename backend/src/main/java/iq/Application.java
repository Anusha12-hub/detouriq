package iq;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;

@SpringBootApplication
public class Application {
    public static void main(String[] args){
        System.err.printf("DetourIQ JVM started: Java %s, %s, max heap %d MiB%n",
            Runtime.version(),System.getProperty("os.arch"),Runtime.getRuntime().maxMemory()/(1024*1024));
        var app=new SpringApplication(Application.class);
        // Check configuration before any bean, including Flyway, can open a connection.
        app.addInitializers(context -> ProductionSettings.validate(context.getEnvironment()));
        app.run(args);
    }
    @Bean BCryptPasswordEncoder encoder(){return new BCryptPasswordEncoder(12);}
    @Bean SecurityFilterChain security(HttpSecurity http,@Value("${FRONTEND_URL:}") String frontend,
        @Value("${app.restrict:false}") boolean restrict)throws Exception{
        var source=new UrlBasedCorsConfigurationSource();
        if(!frontend.isBlank()){
            if(!frontend.matches("https://[A-Za-z0-9.-]+"))throw new IllegalArgumentException("Expected one HTTPS FRONTEND_URL without path");
            var cors=new CorsConfiguration();
            cors.setAllowedOrigins(List.of(frontend));
            cors.setAllowedMethods(List.of("GET","POST","DELETE","OPTIONS","PUT","PATCH"));
            cors.setAllowedHeaders(List.of("Content-Type","X-Detour"));
            cors.setAllowCredentials(true);
            source.registerCorsConfiguration("/api/**",cors);
            http.cors(c->c.configurationSource(source));
        }

        return http.csrf(c->c.disable()).logout(c->c.disable())
            .addFilterBefore(new Gate(),AnonymousAuthenticationFilter.class)
            .authorizeHttpRequests(c->{
                if(!restrict)c.anyRequest().permitAll();
                else c.requestMatchers("/actuator/health","/api/v1/**","/error").permitAll().anyRequest().denyAll();
            }).build();
    }
    static class Gate extends OncePerRequestFilter {
        final Map<String,Integer> counts=new HashMap<>();
        long minute;
        synchronized boolean limited(String key,int limit){
            long now=System.currentTimeMillis()/60000;
            if(minute!=now){minute=now;counts.clear();}
            return counts.merge(key,1,Integer::sum)>limit;
        }
        protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws IOException,ServletException{
            String path=req.getRequestURI();
            if(path.startsWith("/api/")){
                res.setHeader("Cache-Control","no-store");
                boolean auth=path.contains("/auth/");
                boolean routes=path.contains("/routes/")||path.contains("/locations/");
                if(!"GET".equals(req.getMethod())&&!"1".equals(req.getHeader("X-Detour"))){res.sendError(403);return;}
                if(limited(req.getRemoteAddr()+":"+auth+routes,auth?20:routes?30:180)){res.sendError(429);return;}
                if(!Set.of("/api/v1/auth/register","/api/v1/auth/login","/api/v1/shared","/api/v1/routes/more","/api/v1/routes/discover","/api/v1/locations/search","/api/v1/me","/api/v1/places").contains(path)
                   &&(req.getSession(false)==null||req.getSession().getAttribute("user")==null)){res.sendError(401);return;}
            }
            chain.doFilter(req,res);
        }
    }
}
