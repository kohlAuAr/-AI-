package com.campus.business.club;

import com.campus.business.identity.*;
import com.campus.business.membership.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.security.Principal;
import java.util.List;
import java.util.Locale;
import javax.imageio.ImageIO;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class ClubManagementService {
    private static final long MAX_BYTES = 2L * 1024 * 1024;
    private static final int MAX_SIDE = 4096;

    private final ClubRepository clubs;
    private final MembershipRepository memberships;
    private final IdentityService identity;
    private final ClubCatalogCache cache;

    public ClubManagementService(ClubRepository clubs, MembershipRepository memberships, IdentityService identity, ClubCatalogCache cache) {
        this.clubs = clubs; this.memberships = memberships; this.identity = identity; this.cache = cache;
    }

    public List<ClubController.ClubView> mine(Principal principal) {
        return memberships.findByUserIdAndRole(identity.current(principal).getId(), "MANAGER").stream()
                .map(m -> view(clubs.findById(m.getClubId()).orElseThrow())).toList();
    }

    @Transactional
    public ClubController.ClubView create(Principal principal, ClubManagementController.ClubRequest body) {
        Account user = identity.current(principal);
        if (!user.getRole().equals("MANAGER")) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "仅负责人可创建社团");
        Club club = clubs.saveAndFlush(Club.create(body));
        memberships.saveAndFlush(new Membership(user.getId(), club.getId(), "MANAGER"));
        return view(club);
    }

    @Transactional
    public ClubController.ClubView update(Principal principal, Long id, ClubManagementController.ClubRequest body) {
        Club club = ownedClub(principal, id);
        club.update(body); clubs.flush(); cache.evictAfterCommit(id); return view(club);
    }

    /** 上传封面：与海报一样先解码再重新编码，不信任扩展名与内嵌元数据。 */
    @Transactional
    public ClubController.ClubView uploadCover(Principal principal, Long id, MultipartFile file) {
        Club club = ownedClub(principal, id);
        byte[] bytes = readAndReencode(file);
        club.replaceCover(bytes, contentTypeOf(file));
        clubs.flush();
        cache.evictAfterCommit(id);
        return view(club);
    }

    @Transactional
    public ClubController.ClubView removeCover(Principal principal, Long id) {
        Club club = ownedClub(principal, id);
        club.clearCover();
        clubs.flush();
        cache.evictAfterCommit(id);
        return view(club);
    }

    private Club ownedClub(Principal principal, Long id) {
        Club club = clubs.findLockedById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "社团不存在"));
        if (!memberships.existsByUserIdAndClubIdAndRole(identity.current(principal).getId(), id, "MANAGER"))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能维护自己负责的社团");
        return club;
    }

    private byte[] readAndReencode(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请选择封面图片");
        if (file.getSize() > MAX_BYTES) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "封面不能超过 2MB");
        try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(file.getBytes()))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IOException("not an image");
            var reader = readers.next();
            try {
                reader.setInput(input);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!List.of("png", "jpeg", "jpg").contains(format)
                        || reader.getWidth(0) > MAX_SIDE || reader.getHeight(0) > MAX_SIDE) {
                    throw new IOException("unsupported image");
                }
                BufferedImage image = reader.read(0);
                var output = new ByteArrayOutputStream();
                ImageIO.write(image, format, output);
                if (output.size() > MAX_BYTES) {
                    throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "处理后的封面超过 2MB，请压缩后再上传");
                }
                return output.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (ResponseStatusException expected) {
            throw expected;
        } catch (IOException | IllegalArgumentException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "仅支持可读取的 PNG/JPG 图片，宽高各不超过 4096 像素");
        }
    }

    private String contentTypeOf(MultipartFile file) {
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase(Locale.ROOT);
        return name.endsWith(".png") ? "image/png" : "image/jpeg";
    }

    private ClubController.ClubView view(Club club) {
        return new ClubController.ClubView(club.getId(), club.getSlug(), club.getName(), club.getCategory(), club.getDescription(), club.getTags(), club.getCampus(),
                club.isDemo(), club.isRecruiting(), club.getRequirements(), club.getSchedule(), club.getPlace(), club.getAccent(),
                club.getTagline(), club.getNotice(), club.getCoverImage() != null && club.getCoverImage().length > 0,
                memberships.countByClubId(club.getId()));
    }
}
