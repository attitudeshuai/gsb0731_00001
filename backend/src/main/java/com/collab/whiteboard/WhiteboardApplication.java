package com.collab.whiteboard;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import jakarta.annotation.PostConstruct;
import java.util.TimeZone;

@SpringBootApplication
public class WhiteboardApplication {

    @PostConstruct
    public void init() {
        // Force the JVM to operate in UTC so all persisted datetimes are UTC.
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
    }

    public static void main(String[] args) {
        SpringApplication.run(WhiteboardApplication.class, args);
    }
}
