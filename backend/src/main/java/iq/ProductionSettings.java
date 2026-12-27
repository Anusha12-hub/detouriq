package iq;

import org.springframework.core.env.Environment;

final class ProductionSettings {
    private ProductionSettings(){}
    static void validate(Environment env){
        if(!env.matchesProfiles("prod"))return;
        for(String name: new String[]{"DB_USER","DB_PASSWORD","FRONTEND_URL","PROVIDER_AGENT"}){
            if(env.getProperty(name,"").isBlank())throw new IllegalArgumentException("Missing "+name);
        }
        if(!env.getProperty("DB_URL","").matches("jdbc:postgresql://[a-zA-Z0-9.-]+:5432/[a-zA-Z0-9_-]+[?]sslmode=verify-full"))
            throw new IllegalArgumentException("DB_URL must match jdbc:postgresql://HOST:5432/DATABASE?sslmode=verify-full with credentials in DB_USER and DB_PASSWORD");
        if(!env.getRequiredProperty("FRONTEND_URL").matches("https://[A-Za-z0-9.-]+"))
            throw new IllegalArgumentException("FRONTEND_URL must be one HTTPS origin without a path or trailing slash");
    }
}
