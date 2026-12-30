package com.varuna.os.admin;
import jakarta.validation.Valid;import jakarta.validation.constraints.*;import org.springframework.http.HttpStatus;import org.springframework.web.bind.annotation.*;import java.nio.charset.StandardCharsets;import java.security.MessageDigest;
@RestController @RequestMapping("/api/v1/public/analytics")
public class PublicAnalyticsController {
 private final AnalyticsEventRepository repo;
 public PublicAnalyticsController(AnalyticsEventRepository repo){this.repo=repo;}
 @PostMapping("/page-view") @ResponseStatus(HttpStatus.ACCEPTED) public void pageView(@Valid @RequestBody PageView request){String hash;try{hash=java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(request.sessionId().getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}repo.save(new AnalyticsEvent("PAGE_VIEW",request.pagePath(),hash));}
 public record PageView(@NotBlank @Size(max=300) String pagePath,@NotBlank @Size(min=16,max=100) String sessionId){}
}
