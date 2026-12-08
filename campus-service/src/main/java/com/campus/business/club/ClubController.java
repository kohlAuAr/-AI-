package com.campus.business.club;

import java.util.List;
import com.campus.business.membership.MembershipRepository;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/clubs")
public class ClubController {
    private final ClubRepository clubs;
    private final MembershipRepository memberships;
    private final ClubCatalogCache cache;

    public ClubController(ClubRepository clubs, MembershipRepository memberships, ClubCatalogCache cache) {
        this.clubs = clubs;
        this.memberships = memberships;
        this.cache = cache;
    }

    @GetMapping
    public List<ClubView> list() {
        if (!cache.enabled()) return clubs.findAllByOrderByIdAsc().stream().map(c -> withMembers(view(c))).toList();
        return clubs.findIds().stream().map(this::detail).toList();
    }

    @GetMapping("/{id}")
    public ClubView detail(@PathVariable Long id) {
        return withMembers(cache.get(id, () -> view(clubs.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "社团不存在")))));
    }

    /** 公开读取社团封面；未设置封面时返回 404，由前端回退到纯色主题。 */
    @GetMapping("/{id}/cover")
    public ResponseEntity<byte[]> cover(@PathVariable Long id) {
        Club club = clubs.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "社团不存在"));
        byte[] image = club.getCoverImage();
        if (image == null || image.length == 0 || club.getCoverType() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "该社团还没有上传封面");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(club.getCoverType())).body(image);
    }

    private ClubView view(Club club) {
        return new ClubView(club.getId(), club.getSlug(), club.getName(), club.getCategory(), club.getDescription(), club.getTags(), club.getCampus(),
                club.isDemo(), club.isRecruiting(), club.getRequirements(), club.getSchedule(), club.getPlace(), club.getAccent(),
                club.getTagline(), club.getNotice(), club.getCoverImage() != null && club.getCoverImage().length > 0, 0);
    }

    private ClubView withMembers(ClubView club) {
        return new ClubView(club.id(), club.slug(), club.name(), club.category(), club.description(), club.tags(), club.campus(),
                club.demo(), club.recruiting(), club.requirements(), club.schedule(), club.place(), club.accent(),
                club.tagline(), club.notice(), club.hasCover(), memberships.countByClubId(club.id()));
    }

    public record ClubView(Long id, String slug, String name, String category, String description, String tags, String campus,
                           boolean demo, boolean recruiting, String requirements, String schedule, String place,
                           String accent, String tagline, String notice, boolean hasCover, long members) {}
}
