package com.varuna.os.cms;
import com.varuna.os.user.UserEntity;import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="content_pages")
public class ContentPage {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @Column(nullable=false,unique=true,length=120) private String slug;
 @Column(nullable=false,length=180) private String title;
 @Column(length=500) private String excerpt;
 @Column(name="content_markdown",nullable=false,columnDefinition="text") private String contentMarkdown="";
 @Column(name="seo_title",length=180) private String seoTitle;
 @Column(name="seo_description",length=320) private String seoDescription;
 @Column(nullable=false) private boolean published=false;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="updated_by") private UserEntity updatedBy;
 @Column(name="created_at",nullable=false) private Instant createdAt=Instant.now();
 @Column(name="updated_at",nullable=false) private Instant updatedAt=Instant.now();
 public ContentPage(){}
 public UUID getId(){return id;} public String getSlug(){return slug;} public String getTitle(){return title;} public String getExcerpt(){return excerpt;} public String getContentMarkdown(){return contentMarkdown;} public String getSeoTitle(){return seoTitle;} public String getSeoDescription(){return seoDescription;} public boolean isPublished(){return published;} public Instant getUpdatedAt(){return updatedAt;}
 public void update(String title,String excerpt,String contentMarkdown,String seoTitle,String seoDescription,boolean published,UserEntity editor){this.title=title;this.excerpt=excerpt;this.contentMarkdown=contentMarkdown;this.seoTitle=seoTitle;this.seoDescription=seoDescription;this.published=published;this.updatedBy=editor;this.updatedAt=Instant.now();}
 public void setInitial(String slug,String title,String excerpt,String content,String seoTitle,String seoDescription,boolean published,UserEntity editor){this.slug=slug;update(title,excerpt,content,seoTitle,seoDescription,published,editor);}
}
