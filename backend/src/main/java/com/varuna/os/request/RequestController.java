package com.varuna.os.request;
import com.varuna.os.user.*;import jakarta.servlet.http.HttpServletRequest;import jakarta.validation.Valid;import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.web.bind.annotation.*;import org.springframework.http.HttpStatus;import org.springframework.web.server.ResponseStatusException;import java.util.*;
@RestController public class RequestController {
 private final RequestService service;private final UserRepository users;
 public RequestController(RequestService service,UserRepository users){this.service=service;this.users=users;}
 @PostMapping("/api/v1/public/enquiries") @ResponseStatus(HttpStatus.CREATED) public RequestDtos.RequestView publicEnquiry(@Valid @RequestBody RequestDtos.PublicEnquiry req,HttpServletRequest http){return RequestDtos.RequestView.from(service.createPublic(req,http.getRemoteAddr()));}
 @PostMapping("/api/v1/customer/requests") @ResponseStatus(HttpStatus.CREATED) public RequestDtos.RequestView create(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody RequestDtos.CreateRequest req){return RequestDtos.RequestView.from(service.createForCustomer(find(jwt).getId(),req));}
 @GetMapping("/api/v1/customer/requests") public List<RequestDtos.RequestView> mine(@AuthenticationPrincipal Jwt jwt){return service.customerRequests(find(jwt).getId());}
 @GetMapping("/api/v1/customer/requests/{id}/notes") public List<RequestDtos.NoteView> notes(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return service.customerNotes(id,find(jwt).getId());}
 private UserEntity find(Jwt jwt){return users.findByEmailIgnoreCase(jwt.getSubject()).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"User not found."));}
}
