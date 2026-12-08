-- 社团个性化：封面、主题色、一句话简介、公告
-- 只影响展示，不参与招新、报名等业务规则；主题色限定在应用层预设色板内。

ALTER TABLE club ADD COLUMN cover_image LONGBLOB NULL;
ALTER TABLE club ADD COLUMN cover_type VARCHAR(40) NULL;
ALTER TABLE club ADD COLUMN accent VARCHAR(7) NULL;
ALTER TABLE club ADD COLUMN tagline VARCHAR(40) NULL;
ALTER TABLE club ADD COLUMN notice VARCHAR(200) NULL;
