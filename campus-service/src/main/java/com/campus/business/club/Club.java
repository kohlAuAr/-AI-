package com.campus.business.club;

import jakarta.persistence.*;

@Entity
@Table(name = "club")
public class Club {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String name;
    private String category;
    @Column(length = 2000)
    private String description;
    private String tags;
    private String campus;
    private boolean demo;
    @Column(unique = true, length = 64)
    private String slug;
    @Column(columnDefinition = "boolean default true")
    private boolean recruiting = true;
    @Column(length = 500)
    private String requirements;
    private String schedule;
    private String place;

    // 社团个性化：封面、主题色、一句话简介、公告。只影响展示，不参与业务规则。
    @Lob @Column(columnDefinition = "LONGBLOB")
    private byte[] coverImage;
    private String coverType;
    @Column(length = 7)
    private String accent;
    @Column(length = 40)
    private String tagline;
    @Column(length = 200)
    private String notice;

    protected Club() {}

    public Club(String name, String category, String description, String tags, String campus) {
        this.name = name;
        this.category = category;
        this.description = description;
        this.tags = tags;
        this.campus = campus;
        this.demo = true;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getCategory() { return category; }
    public String getDescription() { return description; }
    public String getTags() { return tags; }
    public String getCampus() { return campus; }
    public boolean isDemo() { return demo; }
    public String getSlug() { return slug; }
    public boolean isRecruiting() { return recruiting; }
    public String getRequirements() { return requirements; }
    public String getSchedule() { return schedule; }
    public String getPlace() { return place; }
    public byte[] getCoverImage() { return coverImage; }
    public String getCoverType() { return coverType; }
    public String getAccent() { return accent; }
    public String getTagline() { return tagline; }
    public String getNotice() { return notice; }
    public void replaceCover(byte[] bytes, String type) { this.coverImage = bytes; this.coverType = type; }
    public void clearCover() { this.coverImage = null; this.coverType = null; }
    public void configureTheme(String accent, String tagline, String notice) {
        this.accent = accent; this.tagline = tagline; this.notice = notice;
    }
    public void configureRecruitment(String slug, boolean recruiting, String requirements, String schedule, String place) {
        this.slug = slug; this.recruiting = recruiting; this.requirements = requirements; this.schedule = schedule; this.place = place;
    }
    public static Club create(ClubManagementController.ClubRequest body) {
        Club club = new Club(body.name().trim(), body.category().trim(), body.description().trim(), body.tags().trim(), body.campus().trim());
        club.demo = false;
        club.configureRecruitment(null, body.recruiting(), body.requirements().trim(), body.schedule().trim(), body.place().trim());
        club.configureTheme(ClubTheme.accent(body.accent()), ClubTheme.trim(body.tagline()), ClubTheme.trim(body.notice()));
        return club;
    }
    public void update(ClubManagementController.ClubRequest body) {
        name = body.name().trim(); category = body.category().trim(); description = body.description().trim();
        tags = body.tags().trim(); campus = body.campus().trim();
        configureRecruitment(slug, body.recruiting(), body.requirements().trim(), body.schedule().trim(), body.place().trim());
        configureTheme(ClubTheme.accent(body.accent()), ClubTheme.trim(body.tagline()), ClubTheme.trim(body.notice()));
    }
}
