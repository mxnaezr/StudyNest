
package com.studynest.user_service.service;

import com.studynest.user_service.data.User;
import com.studynest.user_service.data.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.List;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = new BCryptPasswordEncoder();
    }

    // Register user
    public User registerUser(User user) {

        if (user == null ||
                user.getName() == null ||
                user.getEmail() == null ||
                user.getPassword() == null) {
            throw new IllegalArgumentException(
                    "All fields are required."
            );
        }

        user.setName(user.getName().trim());
        user.setEmail(user.getEmail().trim().toLowerCase());

        if (user.getName().isEmpty() ||
                user.getPassword().isEmpty()) {
            throw new IllegalArgumentException(
                    "Name and password cannot be empty."
            );
        }

        if (userRepository.existsByEmail(user.getEmail())) {
            throw new RuntimeException(
                    "Email already registered."
            );
        }

        user.setPassword(
                passwordEncoder.encode(user.getPassword())
        );

        return userRepository.save(user);
    }

    // Login user
    public User loginUser(String email, String password) {

        if (email == null || password == null ||
                email.trim().isEmpty() || password.isEmpty()) {
            throw new IllegalArgumentException(
                    "Email and password are required."
            );
        }

        User user = userRepository.findByEmail(
                email.trim().toLowerCase()
        ).orElseThrow(() ->
                new RuntimeException("Invalid email or password.")
        );

        if (!passwordEncoder.matches(
                password, user.getPassword())) {
            throw new RuntimeException(
                    "Invalid email or password."
            );
        }

        return user;
    }

    // Get all users
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    // Get user by ID
    public User getUserById(Long id) {

        return userRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("User not found.")
                );
    }
}
