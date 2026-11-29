package com.cloudprep.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Swagger UI: http://localhost:8080/swagger-ui.html (click "Authorize" and paste a JWT). */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI cloudPrepOpenApi() {
        return new OpenAPI()
                .info(new Info().title("CloudPrep API").version("1.0")
                        .description("Free AWS certification mock tests: auth, catalog, attempts and admin management."))
                .components(new Components().addSecuritySchemes("bearer",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList("bearer"));
    }
}
