package com.campus.business.club;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/manage/clubs")
public class ClubManagementController {
    private final ClubManagementService clubs;
    public ClubManagementController(ClubManagementService clubs) { this.clubs = clubs; }
    @GetMapping
    public List<ClubController.ClubView> mine(Principal user) { return clubs.mine(user); }
    @PostMapping
    public ClubController.ClubView create(Principal user, @Valid @RequestBody ClubRequest body) { return clubs.create(user, body); }
    @PutMapping("/{id}")
    public ClubController.ClubView update(Principal user, @PathVariable Long id, @Valid @RequestBody ClubRequest body) { return clubs.update(user, id, body); }
    @PostMapping(value = "/{id}/cover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ClubController.ClubView uploadCover(Principal user, @PathVariable Long id, @RequestPart("image") MultipartFile image) {
        return clubs.uploadCover(user, id, image);
    }
    @DeleteMapping("/{id}/cover")
    public ClubController.ClubView removeCover(Principal user, @PathVariable Long id) {
        return clubs.removeCover(user, id);
    }
    public record ClubRequest(@NotBlank @Size(max = 100) String name, @NotBlank @Size(max = 40) String category,
                              @NotBlank @Size(max = 2000) String description, @NotNull @Size(max = 255) String tags,
                              @NotBlank @Size(max = 100) String campus, @NotNull Boolean recruiting,
                              @NotBlank @Size(max = 500) String requirements, @NotBlank @Size(max = 200) String schedule,
                              @NotBlank @Size(max = 200) String place,
                              @Size(max = 7) String accent, @Size(max = 40) String tagline, @Size(max = 200) String notice) {}
}
