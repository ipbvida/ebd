export class LessonAccessPolicy {
  canView(user, lesson) {
    if (user.role === "admin") return true;
    if (user.role === "teacher")
      return lesson.visibility !== "private" || lesson.creatorId === user.id;
    if (user.role === "student")
      return (
        lesson.published !== false &&
        (!lesson.room || lesson.room === user.room)
      );
    return false;
  }

  canManage(user, lesson) {
    return (
      user.role === "admin" ||
      (user.role === "teacher" && lesson.creatorId === user.id)
    );
  }
}
