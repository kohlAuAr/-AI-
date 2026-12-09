package com.campus.business.club;

import com.campus.business.identity.Account;
import com.campus.business.identity.AccountRepository;
import com.campus.business.membership.Membership;
import com.campus.business.membership.MembershipRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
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
    private final PasswordEncoder passwords;

    public PlatformClubController(ClubRepository clubs, MembershipRepository memberships,
                                  AccountRepository accounts, ClubCatalogCache cache, PasswordEncoder passwords) {
        this.clubs = clubs; this.memberships = memberships; this.accounts = accounts; this.cache = cache;
        this.passwords = passwords;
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

    /** 平台管理员开通负责人账号：学生自助注册永远只能是 STUDENT，负责人只能由这里产生。 */
    @PostMapping("/managers")
    @Transactional
    public Candidate createManager(@Valid @RequestBody CreateManagerRequest body) {
        if (accounts.findByUsername(body.username()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "该账号名已被占用");
        }
        Account saved = accounts.saveAndFlush(new Account(body.username(), passwords.encode(body.password()),
                body.name().trim(), body.major() == null ? "" : body.major().trim(), "MANAGER"));
        return new Candidate(saved.getId(), saved.getUsername(), saved.getName());
    }

    public record CreateManagerRequest(
            @NotBlank @Pattern(regexp = "[a-z0-9_]{3,32}") String username,
            @NotBlank @Size(max = 40) String name,
            @Size(max = 80) String major,
            @NotBlank @Size(min = 3, max = 72) String password) {}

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
