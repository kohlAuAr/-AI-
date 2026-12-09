package com.campus.business.club;

import com.campus.business.identity.Account;
import com.campus.business.identity.AccountRepository;
import com.campus.business.membership.Membership;
import com.campus.business.membership.MembershipRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * 平台管理员建社团并指定首任负责人。
 *
 * <p>负责人只能从**已有账号**里选，而且该账号的角色必须是 MANAGER——因为
 * {@code /api/manage/**} 用的是账号角色鉴权，学生账号即使被写成社团负责人也进不了管理端。
 */
@RestController
@RequestMapping("/api/platform/clubs")
public class PlatformClubController {
    private final ClubRepository clubs;
    private final MembershipRepository memberships;
    private final AccountRepository accounts;
    private final ClubCatalogCache cache;

    public PlatformClubController(ClubRepository clubs, MembershipRepository memberships,
                                  AccountRepository accounts, ClubCatalogCache cache) {
        this.clubs = clubs; this.memberships = memberships; this.accounts = accounts; this.cache = cache;
    }

    /** 可作为负责人的账号：角色为 MANAGER，且尚未负责任何社团。 */
    @GetMapping("/manager-candidates")
    public List<Candidate> candidates() {
        return accounts.findAll().stream()
                .filter(account -> account.getRole().equals("MANAGER"))
                .filter(account -> memberships.findByUserIdAndRole(account.getId(), "MANAGER").isEmpty())
                .map(account -> new Candidate(account.getId(), account.getUsername(), account.getName()))
                .toList();
    }

    @PostMapping
    @Transactional
    public ClubController.ClubView create(@Valid @RequestBody CreateRequest body) {
        Account manager = accounts.findById(body.managerAccountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "所选账号不存在"));
        if (!manager.getRole().equals("MANAGER")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "该账号不是负责人角色，无法管理社团");
        }
        if (!memberships.findByUserIdAndRole(manager.getId(), "MANAGER").isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "该账号已经在负责其他社团");
        }
        Club club = clubs.saveAndFlush(Club.create(new ClubManagementController.ClubRequest(
                body.name(), body.category(), body.description(), body.tags(), body.campus(),
                body.recruiting(), body.requirements(), body.schedule(), body.place(),
                body.accent(), body.tagline(), body.notice())));
        memberships.saveAndFlush(new Membership(manager.getId(), club.getId(), "MANAGER"));
        cache.evictAfterCommit(club.getId());
        return new ClubController.ClubView(club.getId(), club.getSlug(), club.getName(), club.getCategory(),
                club.getDescription(), club.getTags(), club.getCampus(), club.isDemo(), club.isRecruiting(),
                club.getRequirements(), club.getSchedule(), club.getPlace(), club.getAccent(), club.getTagline(),
                club.getNotice(), false, 1);
    }

    public record Candidate(Long id, String username, String name) {}

    public record CreateRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Size(max = 40) String category,
            @NotBlank @Size(max = 2000) String description,
            @NotNull @Size(max = 255) String tags,
            @NotBlank @Size(max = 100) String campus,
            @NotNull Boolean recruiting,
            @NotBlank @Size(max = 500) String requirements,
            @NotBlank @Size(max = 200) String schedule,
            @NotBlank @Size(max = 200) String place,
            @Size(max = 7) String accent,
            @Size(max = 40) String tagline,
            @Size(max = 200) String notice,
            @NotNull @Positive Long managerAccountId) {}
}
