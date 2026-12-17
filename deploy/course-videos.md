# 课前预习视频部署

使用包含预习播放器和观看记录接口的同一版前后端。保留原有数据库、存储卷和配置。应用启动时创建 `user_learning_video_progress` 表。旧版应用仅上传视频不会出现新播放器。

## 在 Debian 的 Nginx 上分发

1. 把 `course-videos-v1.zip` 放在服务器的非公开临时目录。解压至 `/srv/coursemate/`，确认文件路径为 `/srv/coursemate/course-videos/v1/ss-2-5.mp4`。共 52 组 MP4、PNG 和 VTT。Nginx 工作进程需要读取权限。
2. 将 [course-videos.nginx.conf](course-videos.nginx.conf) 放入 `/etc/nginx/snippets/`。在现有 CourseMate 站点的 HTTPS `server` 块内加入 `include /etc/nginx/snippets/course-videos.nginx.conf;`。保留原来的应用反向代理和 API 配置。执行 `nginx -t`，检查通过后执行 `systemctl reload nginx`。
3. 在 CourseMate 域名下访问 `/learn/preview?lesson=ss-2-5`。登录后播放并暂停，刷新后应从上次的位置继续。用教师账号选择学生所在班级，点击刷新核对进度。
4. 可用下方命令检查分段读取。将域名替换为实际站点，正常应返回 HTTP 206 和匹配的 `Content-Range`。

```sh
curl -sS -D - -o /dev/null -r 0-1023 https://example.org/course-videos/v1/ss-2-5.mp4
```

静态资源默认可凭地址直接读取。若只允许校内或登录用户查看，请在发布前为媒体路径配置对应的网关访问控制。个人进度和班级名单由应用鉴权。不要缓存或公开 `/api/` 下的响应。媒体目录只放发布文件，请保留原始录音、参考音频和模型在本地。

## 其他部署方式

- 使用已有 Go 静态服务时，可在当前 Compose 文件的 `app.volumes` 追加 `/srv/coursemate/course-videos:/app/frontend/out/course-videos:ro`，然后按现有部署方式更新应用。无需另启媒体容器。
- 使用 CDN 时，在构建前端或构建 Docker 镜像时将 `NEXT_PUBLIC_COURSE_VIDEO_BASE_URL` 设为媒体路径，例如 `https://cdn.example.org/course-videos`。静态导出后更换该值需要重新构建，保持同域路径并通过网关切换来源则无需修改前端。跨域媒体服务需允许站点来源读取 MP4 和 VTT，支持字节范围请求并返回正确的媒体类型。
- 开发环境使用 `apps/web/public/course-videos/v1/`。本地重新准备文件见[前端说明](../apps/web/README.md)。第四章沿用 `ss-5-*`，两个附录用 `ss-a-*` 和 `ss-b-*`。不要将完整制作目录映射到网站。
