// 测试替身：给后台页面用的假云服务，带一套最小的 auth + database
export const calls = []
export const state = {
  session: null,
  rows: [],
  failSignIn: false,
}

export const cloud = {
  auth: {
    async getSession() {
      calls.push(['getSession'])
      return { data: state.session }
    },
    async signInWithPassword(cred) {
      calls.push(['signInWithPassword', cred])
      if (state.failSignIn) return { error: { message: 'Invalid login credentials' } }
      state.session = { user: { email: cred.email } }
      return { data: state.session }
    },
    async signInWithOtp(cred) {
      calls.push(['signInWithOtp', cred])
      return {
        data: {
          verify: async (input) => {
            calls.push(['verify', input])
            state.session = { user: { email: cred.email } }
            return { data: state.session }
          },
        },
      }
    },
    // 真·忘记密码：发 PASSWORD_RESET 用途的码，updateUser 里改密并自动登录
    async resetPasswordForEmail(email) {
      calls.push(['resetPasswordForEmail', email])
      return {
        data: {
          updateUser: async (input) => {
            calls.push(['updateUser', input])
            state.session = { user: { email } }
            return { data: state.session }
          },
        },
      }
    },
    async signOut() {
      calls.push(['signOut'])
      state.session = null
      return { data: null }
    },
  },
  database: {
    from(table) {
      return {
        select() {
          return {
            order(col, opts) {
              calls.push(['select', table, col, opts])
              return Promise.resolve({ data: state.rows, error: null })
            },
          }
        },
      }
    },
  },
}
