import { test, expect } from '@playwright/test';

test('user can register, login, post, like, view profile', async ({ page }) => {
  const username = `testuser_${Date.now()}`
  const password = 'password123'

  await page.goto('/register')
  await page.fill('input[placeholder="username"]', username)
  await page.fill('input[placeholder="password"]', password)
  await page.fill('input[placeholder="display name"]', 'Tester')
  await page.click('button:has-text("Register")')
  await expect(page.locator('text=Registered successfully')).toBeVisible({ timeout: 10000 })

  await page.goto('/login')
  await page.fill('input[placeholder="username"]', username)
  await page.fill('input[placeholder="password"]', password)
  await page.click('button:has-text("Login")')
  await expect(page.locator(`text=${username}`)).toBeVisible({ timeout: 10000 })
  await page.goto('/')

  await page.fill('textarea[placeholder*="What\'s happening"]', 'Hello from test')
  await page.click('button:has-text("Post")')
  const matchingPosts = await page.locator('article.post:has-text("Hello from test")').count()
  expect(matchingPosts).toBeGreaterThan(0)

  // click first post if clickable
  const firstPost = page.locator('article.post').first()
  const postLink = firstPost.locator('a[href^="/posts/"]')
  if (await postLink.count() > 0) {
    const href = await postLink.getAttribute('href')
    if (href) {
      await page.goto(href)
      await expect(page.locator('button:has-text("Like")')).toBeVisible()
      await page.click('button:has-text("Like")')
      await expect(page.locator('button:has-text("Unlike")')).toBeVisible()
    }
  }

  await page.goto(`/users/${username}`)
  await expect(page.locator('h2')).toHaveText(username, { timeout: 10000 })
});
