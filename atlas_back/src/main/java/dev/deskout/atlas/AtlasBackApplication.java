package dev.deskout.atlas;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class AtlasBackApplication {

    public static void main(String[] args) {
        SpringApplication.run(AtlasBackApplication.class, args);
    }
}
