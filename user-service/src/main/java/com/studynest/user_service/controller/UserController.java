
package com.studynest.user_service.controller;

import com.studynest.user_service.data.User;
import com.studynest.user_service.service.UserService;
import com.studynest.user_service.service.PasswordResetService;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = {
        "http://localhost:8081",
        "http://localhost:8082"
})
public class UserController {

    private final UserService userService;
    private final PasswordResetService passwordResetService;

    public UserController(
            UserService userService,
            PasswordResetService passwordResetService
    ) {
        this.userService = userService;
        this.passwordResetService = passwordResetService;
    }

    // REGISTER
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse registerUser(
            @RequestBody RegisterRequest request
    ) {
        User user = new User(
                request.email(),
                request.name(),
                request.password()
        );

        User savedUser = userService.registerUser(user);

        return toUserResponse(savedUser);
    }

    // LOGIN
    @PostMapping("/login")
    public UserResponse loginUser(
            @RequestBody LoginRequest request
    ) {
        User user = userService.loginUser(
                request.email(),
                request.password()
        );

        return toUserResponse(user);
    }

    // GET ALL USERS
    @GetMapping
    public List<UserResponse> getAllUsers() {
        return userService.getAllUsers()
                .stream()
                .map(this::toUserResponse)
                .toList();
    }

    // GET USER BY ID
    @GetMapping("/{id}")
    public UserResponse getUserById(@PathVariable Long id) {
        return toUserResponse(userService.getUserById(id));
    }

    // FORGOT PASSWORD
    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(
            @RequestBody ForgotPasswordRequest request
    ) {
        passwordResetService.forgotPassword(request.email());

        return new MessageResponse(
                "If an account exists for that email, a reset link has been sent."
        );
    }

    // RESET PASSWORD
    @PostMapping("/reset-password")
    public MessageResponse resetPassword(
            @RequestBody ResetPasswordRequest request
    ) {
        passwordResetService.resetPassword(
                request.token(),
                request.newPassword()
        );

        return new MessageResponse(
                "Your password has been updated successfully."
        );
    }

    private UserResponse toUserResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getName(),
                user.getEmail()
        );
    }

    // REQUEST RECORDS

    public record RegisterRequest(
            String name,
            String email,
            String password
    ) {}

    public record LoginRequest(
            String email,
            String password
    ) {}

    public record ForgotPasswordRequest(
            String email
    ) {}

    public record ResetPasswordRequest(
            String token,
            String newPassword
    ) {}

    // RESPONSE RECORDS

    public record UserResponse(
            Long id,
            String name,
            String email
    ) {}

    public record MessageResponse(
            String message
    ) {}
}
