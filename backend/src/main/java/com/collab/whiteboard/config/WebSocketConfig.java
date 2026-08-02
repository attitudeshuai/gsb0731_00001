package com.collab.whiteboard.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * Native WebSocket + STOMP configuration (no SockJS fallback, no Socket.IO).
 *
 * <p>Clients connect to {@code /ws} using a raw WebSocket, then use STOMP framing:
 * <ul>
 *   <li>subscribe to {@code /topic/whiteboard/{id}} for broadcast events</li>
 *   <li>send to {@code /app/whiteboard/{id}/...} for inbound messages</li>
 * </ul>
 *
 * <p>The inbound channel is guarded by {@link StompAuthChannelInterceptor},
 * which authenticates the JWT on CONNECT and authorizes whiteboard
 * SUBSCRIBE/SEND frames against space membership.
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final StompAuthChannelInterceptor authChannelInterceptor;

    public WebSocketConfig(StompAuthChannelInterceptor authChannelInterceptor) {
        this.authChannelInterceptor = authChannelInterceptor;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // In-memory simple broker for topic destinations.
        registry.enableSimpleBroker("/topic");
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // Native WebSocket endpoint. No withSockJS() -> raw WS as required.
        registry.addEndpoint("/ws").setAllowedOriginPatterns("*");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        // Authenticate + authorize every inbound STOMP frame.
        registration.interceptors(authChannelInterceptor);
    }
}

