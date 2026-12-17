export function dashboardPathFor(userType: string) {
  if (userType === "associate") return "/associate/dashboard"
  if (userType === "admin") return "/admin/dashboard"
  return "/buyer"
}
