package com.whiteboard.config;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * STOMP CONNECT 帧鉴权：从原生 header Authorization 解析 Bearer token，
 * 校验通过后以 username 作为会话 Principal，失败则拒绝连接。
 */
@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;

    public WebSocketAuthInterceptor(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
            String auth = accessor.getFirstNativeHeader("Authorization");
            if (auth == null || !auth.startsWith("Bearer ")) {
                throw new IllegalArgumentException("缺少 Authorization 头，拒绝连接");
            }
            String token = auth.substring(7);
            String username;
            try {
                username = jwtService.extractUsername(token);
            } catch (Exception e) {
                throw new IllegalArgumentException("token 无效，拒绝连接");
            }
            accessor.setUser(new UsernamePasswordAuthenticationToken(username, null, List.of()));
        }
        return message;
    }
}
