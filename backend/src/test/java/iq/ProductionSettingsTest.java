package iq;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class ProductionSettingsTest {
    @Test void requiresVerifiedJdbcAndSeparateCredentials(){
        var env=new MockEnvironment().withProperty("DB_USER","app").withProperty("DB_PASSWORD","fixture")
            .withProperty("PROVIDER_AGENT","DetourIQ").withProperty("FRONTEND_URL","https://example.org");
        String url="jdbc:postgresql://example.org:5432/detour?sslmode=verify-full";
        env.setActiveProfiles("prod");
        assertDoesNotThrow(()->ProductionSettings.validate(env.withProperty("DB_URL",url)));
        for(String bad:new String[]{url.substring(5),url.replace("verify-full","disable"),url+"&sslmode=disable",
                url.replace(":5432",""),url.replace("verify-full","require"),url.replace("example.org","user:fixture@example.org")}){
            var error=assertThrows(IllegalArgumentException.class,()->ProductionSettings.validate(env.withProperty("DB_URL",bad)));
            assertFalse(error.getMessage().contains("fixture"));
        }
    }
    @Test void usernameAliasDoesNotSupplyDBUser(){
        var env=new MockEnvironment().withProperty("DB_USERNAME","fixture");
        assertDoesNotThrow(()->ProductionSettings.validate(env));
        env.setActiveProfiles("prod");
        assertEquals("Missing DB_USER",assertThrows(IllegalArgumentException.class,()->ProductionSettings.validate(env)).getMessage());
    }
}
