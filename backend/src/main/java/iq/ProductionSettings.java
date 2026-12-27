package iq;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

@Configuration(proxyBeanMethods=false)
@Profile("prod")
class ProductionSettings {
    ProductionSettings(Environment env){
        for(String name: new String[]{"DB_USER","DB_PASSWORD","FRONTEND_URL","PROVIDER_AGENT"}){
            if(env.getRequiredProperty(name).isBlank())throw new IllegalArgumentException("Missing "+name);
        }
        if(!env.getRequiredProperty("DB_URL").matches("jdbc:postgresql://[a-zA-Z0-9.-]+:5432/[a-zA-Z0-9_-]+[?]sslmode=verify-full"))
            throw new IllegalArgumentException("Use a PostgreSQL JDBC URL with port 5432 and sslmode=verify-full");
    }
}
