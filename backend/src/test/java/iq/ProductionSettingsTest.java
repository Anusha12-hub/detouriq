package iq;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class ProductionSettingsTest {
    @Test void requiresVerifiedJdbcAndSeparateCredentials(){
        var env=new MockEnvironment().withProperty("DB_USER","app").withProperty("DB_PASSWORD","fixture")
            .withProperty("PROVIDER_AGENT","DetourIQ").withProperty("FRONTEND_URL","https://example.org");
        String url="jdbc:postgresql://example.org:5432/detour?sslmode=verify-full";
        assertDoesNotThrow(()->new ProductionSettings(env.withProperty("DB_URL",url)));
        for(String bad:new String[]{url.substring(5),url.replace("verify-full","disable"),url+"&sslmode=disable"})
            assertThrows(IllegalArgumentException.class,()->new ProductionSettings(env.withProperty("DB_URL",bad)));
    }
}
