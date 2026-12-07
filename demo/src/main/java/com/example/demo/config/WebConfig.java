package com.example.demo.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    // المتصفح يمنع صفحات الواجهه تكلم السيرفر لان عناوينهم مختلفه، هذا الملف يعطيها الاذن
    // * معناها يسمح لاي عنوان، وهذا للتطوير بس، وقت الرفع نحط عنوان الواجهه الحقيقي
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOriginPatterns("*")
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*");
    }
}
