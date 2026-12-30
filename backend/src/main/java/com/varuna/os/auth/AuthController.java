package com.varuna.os.auth;

import com.varuna.os.config.AppProperties;
import com.varuna.os.user.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.Duration;
import java.util.Map;

@RestController @RequestMapping("/api/v1/auth")
public class AuthController {
 private final AuthService auth;private final UserRepository users;private final AppProperties props;
 public AuthController(AuthService auth,UserRepository users,AppProperties props){this.auth=auth;this.users=users;this.props=props;}
 @PostMapping("/register") public ResponseEntity<?> register(@Valid @RequestBody UserDtos.RegisterRequest req){
   UserEntity user=auth.register(req);
   String message=props.getAuth().isRequireEmailVerification()?"Account created. Check your email for a verification link before signing in.":"Account created. You can now sign in to your Varuna dashboard.";
   return ResponseEntity.status(201).body(Map.of("message",message,"userId",user.getId(),"emailVerificationRequired",props.getAuth().isRequireEmailVerification()));
 }
 @PostMapping("/verify") public ResponseEntity<?> verifyEmail(@Valid @RequestBody AuthDtos.TokenRequest req){auth.verifyEmail(req.token());return ResponseEntity.ok(Map.of("message","Email verified. You can now sign in."));}
 @PostMapping("/password/forgot") public ResponseEntity<?> forgotPassword(@Valid @RequestBody AuthDtos.ForgotPasswordRequest req){auth.requestPasswordReset(req.email());return ResponseEntity.ok(Map.of("message","If an active account exists for that address, a password-reset email has been sent."));}
 @PostMapping("/password/reset") public ResponseEntity<?> resetPassword(@Valid @RequestBody AuthDtos.ResetPasswordRequest req){auth.resetPassword(req.token(),req.newPassword());return ResponseEntity.ok(Map.of("message","Password updated. Please sign in again."));}
 @PostMapping("/login") public ResponseEntity<UserDtos.AuthResponse> login(@Valid @RequestBody UserDtos.LoginRequest req,HttpServletRequest request){
   AuthService.IssuedTokens t=auth.login(req,request.getHeader("User-Agent"),clientIp(request));return issueResponse(t);
 }
 @PostMapping("/refresh") public ResponseEntity<UserDtos.AuthResponse> refresh(@CookieValue(name="VARUNA_REFRESH",required=false) String cookie,@CookieValue(name="VARUNA_CSRF",required=false) String csrfCookie,@RequestHeader(name="X-CSRF-TOKEN",required=false) String csrfHeader,HttpServletRequest request){
   validateCsrf(csrfCookie,csrfHeader);AuthService.IssuedTokens t=auth.refresh(cookie,request.getHeader("User-Agent"),clientIp(request));return issueResponse(t);
 }
 @PostMapping("/logout") public ResponseEntity<?> logout(@CookieValue(name="VARUNA_REFRESH",required=false) String cookie,@CookieValue(name="VARUNA_CSRF",required=false) String csrfCookie,@RequestHeader(name="X-CSRF-TOKEN",required=false) String csrfHeader){
   validateCsrf(csrfCookie,csrfHeader);auth.logout(cookie);return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE,clearCookie("VARUNA_REFRESH",true).toString(),clearCookie("VARUNA_CSRF",false).toString()).body(Map.of("message","Signed out."));
 }
 @GetMapping("/me") public UserDtos.UserView me(@AuthenticationPrincipal Jwt jwt){return UserDtos.UserView.from(findUser(jwt));}
 private ResponseEntity<UserDtos.AuthResponse> issueResponse(AuthService.IssuedTokens t){
   String refresh=ResponseCookie.from("VARUNA_REFRESH",t.refreshToken()).httpOnly(true).secure(props.getCookie().isSecure()).sameSite(props.getCookie().getSameSite()).path("/api/v1/auth").maxAge(Duration.ofDays(props.getAuth().getRefreshDays())).build().toString();
   String csrfValue=randomCsrf();
   String csrf=ResponseCookie.from("VARUNA_CSRF",csrfValue).httpOnly(false).secure(props.getCookie().isSecure()).sameSite(props.getCookie().getSameSite()).path("/api/v1/auth").maxAge(Duration.ofDays(props.getAuth().getRefreshDays())).build().toString();
   // Return the same non-sensitive CSRF value in an exposed response header for the portal.
   return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE,refresh,csrf).header("X-CSRF-TOKEN",csrfValue).body(new UserDtos.AuthResponse(t.accessToken(),"Bearer",t.expiresInSeconds(),UserDtos.UserView.from(t.user())));
 }
 private String randomCsrf(){byte[] b=new byte[24];new java.security.SecureRandom().nextBytes(b);return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(b);}
 private ResponseCookie clearCookie(String name,boolean httpOnly){return ResponseCookie.from(name,"").httpOnly(httpOnly).secure(props.getCookie().isSecure()).sameSite(props.getCookie().getSameSite()).path("/api/v1/auth").maxAge(Duration.ZERO).build();}
 private void validateCsrf(String cookie,String header){if(cookie==null||header==null||!java.security.MessageDigest.isEqual(cookie.getBytes(),header.getBytes()))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Refresh security check failed. Reload and sign in again.");}
 private UserEntity findUser(Jwt jwt){return users.findByEmailIgnoreCase(jwt.getSubject()).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Account no longer exists."));}
 private String clientIp(HttpServletRequest r){return r.getRemoteAddr();}
}
