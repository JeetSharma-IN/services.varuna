package com.varuna.os.user;
import com.varuna.os.audit.AuditService;import jakarta.validation.Valid;import org.springframework.http.HttpStatus;import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.web.bind.annotation.*;import org.springframework.web.server.ResponseStatusException;import java.time.LocalDate;import java.util.UUID;
@RestController @RequestMapping("/api/v1/customer/profile")
public class UserController {
 private final UserRepository repo;private final AuditService audit;
 public UserController(UserRepository repo,AuditService audit){this.repo=repo;this.audit=audit;}
 @GetMapping public UserDtos.UserView get(@AuthenticationPrincipal Jwt jwt){return UserDtos.UserView.from(find(jwt));}
 @org.springframework.transaction.annotation.Transactional @PutMapping public UserDtos.UserView update(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody UserDtos.UpdateProfileRequest req){UserEntity u=find(jwt);if(req.dateOfBirth()!=null&&req.dateOfBirth().isAfter(LocalDate.now().minusYears(13)))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Date of birth must indicate an account holder aged 13 or older.");u.setFullName(req.fullName().trim());u.setPhone(req.phone());u.setCountry(req.country());u.setCity(req.city());u.setDateOfBirth(req.dateOfBirth());repo.save(u);audit.record(u.getId(),"PROFILE_UPDATED","USER",u.getId().toString(),null,"Customer updated profile details");return UserDtos.UserView.from(u);}
 private UserEntity find(Jwt jwt){return repo.findByEmailIgnoreCase(jwt.getSubject()).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"User not found."));}
}
