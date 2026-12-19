// Who is using the app right now: guest (localStorage) or a logged-in
// account (MongoDB via API). AuthContext owns this state; services read it.
export const AUTH_EVENT = 'focusflow:auth-changed'

let currentUser = null

export function getCurrentUser() { return currentUser }
export function isAuthenticated() { return !!currentUser }

export function setCurrentUser(user) {
  currentUser = user || null
  try {
    window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: { user: currentUser } }))
  } catch { /* non-browser */ }
}
