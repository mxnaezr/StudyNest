package com.studynest.user_service.controller;

import com.studynest.user_service.data.User;
import com.studynest.user_service.service.UserService;
import com.studynest.user_service.service.PasswordResetService;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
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

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse registerUser(@RequestBody RegisterRequest request) {
        User user = new User(
                request.email(),
                request.name(),
                request.password()
        );
        return toUserResponse(userService.registerUser(user));
    }

    @PostMapping("/login")
    public UserResponse loginUser(@RequestBody LoginRequest request) {
        return toUserResponse(
                userService.loginUser(request.email(), request.password())
        );
    }

    @GetMapping
    public List<UserResponse> getAllUsers() {
        return userService.getAllUsers()
                .stream()
                .map(this::toUserResponse)
                .toList();
    }

    @GetMapping("/{id}")
    public UserResponse getUserById(@PathVariable Long id) {
        return toUserResponse(userService.getUserById(id));
    }

    @PutMapping("/{id}")
    public UserResponse updateUser(
            @PathVariable Long id,
            @RequestBody UpdateProfileRequest request
    ) {
        return toUserResponse(
                userService.updateUser(id, request.name(), request.email())
        );
    }

    // UPLOAD PROFILE PICTURE
    @PostMapping(
            value = "/{id}/profile-picture",
            consumes = "multipart/form-data"
    )
    public UserResponse uploadProfilePicture(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file
    ) {
        return toUserResponse(
                userService.updateProfilePicture(id, file)
        );
    }

    // REMOVE PROFILE PICTURE
    @DeleteMapping("/{id}/profile-picture")
    public UserResponse removeProfilePicture(@PathVariable Long id) {
        return toUserResponse(
                userService.removeProfilePicture(id)
        );
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(
            @RequestBody ForgotPasswordRequest request
    ) {
        passwordResetService.forgotPassword(request.email());
        return new MessageResponse(
                "If an account exists for that email, a reset link has been sent."
        );
    }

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
                user.getEmail(),
                user.getProfilePicture()
        );
    }

    public record RegisterRequest(
            String name,
            String email,
            String password
    ) {}

    public record LoginRequest(
            String email,
            String password
    ) {}

    public record UpdateProfileRequest(
            String name,
            String email
    ) {}

    public record ForgotPasswordRequest(String email) {}

    public record ResetPasswordRequest(
            String token,
            String newPassword
    ) {}

    public record UserResponse(
            Long id,
            String name,
            String email,
            String profilePicture
    ) {}

    public record MessageResponse(String message) {}
}