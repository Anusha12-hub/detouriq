package iq;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:test;MODE=PostgreSQL",
    "FRONTEND_URL=https://planner.example.org","app.demo=false","app.restrict=true"})
@AutoConfigureMockMvc
class ApiTest {
    @Autowired MockMvc mvc;
    @Test void deploymentPolicy() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/me").header("Origin","https://unknown.example.org"))
            .andExpect(status().isForbidden());
        mvc.perform(options("/api/v1/me").header("Origin","https://planner.example.org")
            .header("Access-Control-Request-Method","GET").header("Access-Control-Request-Headers","X-Detour"))
            .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Credentials","true"));
        mvc.perform(post("/api/v1/routes/discover").header("X-Detour","1").contentType("application/json").content("""
            {"from":"Tirupati","to":"Bengaluru","demo":true,"interests":[],"exclude":[],"visit":30,
             "departure":"2026-12-27T12:00:00Z"}
            """)).andExpect(status().isUnprocessableEntity());
    }
    @Test void permissions() throws Exception{
        mvc.perform(get("/api/v1/journeys")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/register")).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/places")).andExpect(status().isOk());
    }
}
