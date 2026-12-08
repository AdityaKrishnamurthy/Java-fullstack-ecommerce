package com.ecommerce.service;

import com.ecommerce.dto.request.UpdateProfileRequest;
import com.ecommerce.dto.response.UserResponse;
import com.ecommerce.exception.BadRequestException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.model.User;
import com.ecommerce.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final MongoTemplate mongoTemplate;

    public User getCurrentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
    }

    public UserResponse getCurrentUserProfile() {
        return UserResponse.fromUser(getCurrentUser());
    }

    @Transactional
    public UserResponse updateProfile(UpdateProfileRequest request) {
        User user = getCurrentUser();

        if (hasValue(request.getFirstName())) {
            user.setFirstName(request.getFirstName().trim());
        }
        if (hasValue(request.getLastName())) {
            user.setLastName(request.getLastName().trim());
        }
        if (request.getPhone() != null) {
            user.setPhone(request.getPhone().trim());
        }
        if (hasValue(request.getProfileImage())) {
            user.setProfileImage(request.getProfileImage());
        }

        boolean hasAddressField = request.getStreet() != null || request.getCity() != null
                || request.getState() != null || request.getZipCode() != null
                || request.getCountry() != null;
        if (hasAddressField) {
            User.Address address = user.getAddress();
            if (address == null) {
                address = new User.Address();
            }
            if (request.getStreet() != null) address.setStreet(request.getStreet());
            if (request.getCity() != null) address.setCity(request.getCity());
            if (request.getState() != null) address.setState(request.getState());
            if (request.getZipCode() != null) address.setZipCode(request.getZipCode());
            if (request.getCountry() != null) address.setCountry(request.getCountry());
            user.setAddress(address);
        }

        user = userRepository.save(user);
        return UserResponse.fromUser(user);
    }

    private boolean hasValue(String value) {
        return value != null && !value.trim().isEmpty();
    }

    // Admin methods
    public Page<UserResponse> getAllUsers(Pageable pageable) {
        return userRepository.findAll(pageable).map(UserResponse::fromUser);
    }

    public Page<UserResponse> searchUsers(String queryText, Pageable pageable) {
        Query mongoQuery = new Query();
        if (StringUtils.hasText(queryText)) {
            String regex = Pattern.quote(queryText.trim());
            mongoQuery.addCriteria(new Criteria().orOperator(
                    Criteria.where("email").regex(regex, "i"),
                    Criteria.where("firstName").regex(regex, "i"),
                    Criteria.where("lastName").regex(regex, "i")
            ));
        }
        long total = mongoTemplate.count(mongoQuery, User.class);
        List<User> users = mongoTemplate.find(mongoQuery.with(pageable), User.class);
        List<UserResponse> content = new ArrayList<>();
        users.forEach(user -> content.add(UserResponse.fromUser(user)));
        return new PageImpl<>(content, pageable, total);
    }

    public UserResponse getUserById(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        return UserResponse.fromUser(user);
    }

    public void toggleUserStatus(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        user.setActive(!user.isActive());
        userRepository.save(user);
    }

    public UserResponse updateUserRole(String userId, String role) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        if (!StringUtils.hasText(role)) {
            throw new BadRequestException("Role is required");
        }

        User.Role parsedRole;
        try {
            parsedRole = User.Role.valueOf(role.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Unknown role: " + role);
        }

        user.getRoles().clear();
        user.getRoles().add(User.Role.USER);
        if (parsedRole == User.Role.ADMIN) {
            user.getRoles().add(User.Role.ADMIN);
        }

        user = userRepository.save(user);
        return UserResponse.fromUser(user);
    }

    public void activateUser(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        user.setActive(true);
        userRepository.save(user);
    }

    public void deactivateUser(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        user.setActive(false);
        userRepository.save(user);
    }
}
