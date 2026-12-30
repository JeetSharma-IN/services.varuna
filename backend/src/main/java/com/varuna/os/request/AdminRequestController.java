package com.varuna.os.request;

import com.varuna.os.user.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/v1/admin/requests")
public class AdminRequestController {
    private final RequestService service;
    private final UserRepository users;

    public AdminRequestController(RequestService service, UserRepository users) {
        this.service = service;
        this.users = users;
    }

    @GetMapping
    public List<RequestDtos.AdminRequestView> all(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "250") int size) {
        return service.allAdminRequests(page, size);
    }

    @GetMapping(value = "/export.csv", produces = "text/csv;charset=UTF-8")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER','STAFF','MEDICAL_COORDINATOR')")
    public ResponseEntity<byte[]> exportCsv() {
        byte[] bytes = service.exportCsv().getBytes(StandardCharsets.UTF_8);
        String filename = "varuna-leads-" + LocalDate.now() + ".csv";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(new MediaType("text", "csv", StandardCharsets.UTF_8));
        headers.setContentDisposition(ContentDisposition.attachment().filename(filename).build());
        return new ResponseEntity<>(bytes, headers, HttpStatus.OK);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RequestDtos.AdminRequestView create(@AuthenticationPrincipal Jwt jwt,
                                               @Valid @RequestBody RequestDtos.AdminCreateRequest req) {
        return RequestDtos.AdminRequestView.from(service.createByStaff(req, find(jwt).getId()));
    }

    @PatchMapping("/{id}")
    public RequestDtos.AdminRequestView update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                               @Valid @RequestBody RequestDtos.UpdateRequest req,
                                               HttpServletRequest http) {
        return RequestDtos.AdminRequestView.from(service.update(id, req, find(jwt).getId(), http.getRemoteAddr()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, HttpServletRequest http) {
        service.deleteRequest(id, find(jwt).getId(), http.getRemoteAddr());
    }

    @GetMapping("/{id}/notes")
    public List<RequestDtos.NoteView> notes(@PathVariable UUID id) {
        return service.adminNotes(id);
    }

    @PostMapping("/{id}/notes")
    @ResponseStatus(HttpStatus.CREATED)
    public RequestDtos.NoteView addNote(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                        @Valid @RequestBody RequestDtos.AddNote req) {
        return service.addNote(id, req, find(jwt).getId());
    }

    private UserEntity find(Jwt jwt) {
        return users.findByEmailIgnoreCase(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
    }
}
