package com.glazid.config;

import com.glazid.security.JwtAuthenticationFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Spring Security configuration for stateless JWT-based authentication.
 */
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    /**
     * Configure the security filter chain.
     */
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Public endpoints
                        .requestMatchers("/api/auth/login").permitAll()
                        .requestMatchers("/api/auth/me").authenticated()
                        .requestMatchers("/api/public/**").permitAll()
                        .requestMatchers("/error").permitAll()

                        // Anti-BFLA: Owner-only administrative & financial endpoints
                        .requestMatchers("/api/finance/**").hasRole("OWNER")
                        .requestMatchers("/api/settings/**").hasRole("OWNER")
                        .requestMatchers("/api/reminders/**").hasRole("OWNER")
                        .requestMatchers("/api/ai/**").hasRole("OWNER")
                        .requestMatchers("/api/booking-links/**").hasRole("OWNER")
                        .requestMatchers("/api/booking-requests/**").hasRole("OWNER")
                        .requestMatchers("/api/staff/**").hasRole("OWNER")
                        .requestMatchers("/api/customers/**").hasRole("OWNER")
                        .requestMatchers("/api/vehicles/**").hasRole("OWNER")
                        .requestMatchers("/api/dashboard/owner").hasRole("OWNER")
                        .requestMatchers(HttpMethod.POST, "/api/services/**").hasRole("OWNER")
                        .requestMatchers(HttpMethod.PUT, "/api/services/**").hasRole("OWNER")
                        .requestMatchers(HttpMethod.GET, "/api/bookings/calendar").hasRole("OWNER")
                        .requestMatchers(HttpMethod.POST, "/api/bookings/*/claim").hasRole("STAFF")
                        .requestMatchers(HttpMethod.POST, "/api/bookings/**").hasRole("OWNER")
                        .requestMatchers(HttpMethod.PUT, "/api/bookings/**").hasRole("OWNER")
                        .requestMatchers(HttpMethod.DELETE, "/api/bookings/**").hasRole("OWNER")

                        // Remaining operational endpoints (OWNER & STAFF; object-level anti-BOLA enforced in services)
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll()
                )
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    /**
     * Provide the AuthenticationManager bean.
     */
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    /**
     * Provide the BCrypt password encoder.
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * Configure CORS settings.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }
}
