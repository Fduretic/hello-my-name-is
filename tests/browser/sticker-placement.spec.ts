import { test, expect, Page } from '@playwright/test';

async function checkClearance(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const glass = document.querySelector('.crt-screen')!.getBoundingClientRect();
    return [...document.querySelectorAll('visitor-sticker.placed')].every(element => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.left >= 0 && box.right <= innerWidth &&
        box.top >= 0 && box.bottom <= innerHeight &&
        (box.right <= glass.left || box.left >= glass.right ||
          box.bottom <= glass.top || box.top >= glass.bottom);
    });
  })).toBe(true);
}

test('previews and tilted stickers stay clear of the glass across layouts', async ({ page }) => {
  const saved = [
    { id: 1, name: 'Alex', color: 2, font: 1, x: .5, y: .5, tilt: 11 },
    { id: 2, name: 'Sam', color: 3, font: 2, x: .2, y: .4, tilt: -11 },
  ];
  await page.route('**/api/stickers', route => {
    const posting = route.request().method() === 'POST';
    if (posting) {
      saved.push({ ...route.request().postDataJSON(), id: 3, tilt: -11 });
    }
    return route.fulfill({ status: posting ? 201 : 200, json: { stickers: saved, mine: saved.length === 3 ? 3 : null } });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1600, height: 840 });
  await page.goto('/');
  await expect(page.locator('.placed')).toHaveCount(2);
  await checkClearance(page);
  await page.getByRole('button', { name: 'Leave your hello' }).click();
  await page.getByPlaceholder('Your name').fill('Robin');
  await page.getByText('Choose a spot').click();
  const preview = page.locator('.floating');
  await expect(preview).toBeVisible();
  const screen = (await page.locator('.crt-screen').boundingBox())!;
  await page.mouse.click(screen.x - 1, 400);
  await expect(preview).toHaveCSS('top', '400px');
  await checkClearance(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await preview.boundingBox())!.x).toBeGreaterThan(screen.x + screen.width);
  await checkClearance(page);
  await page.mouse.click(800, 420);
  await expect(preview).toHaveCSS('top', '420px');
  await checkClearance(page);
  const position = (await preview.boundingBox())!;
  await page.getByRole('button', { name: 'Stick it here' }).click();
  await expect(page.locator('.mine')).toBeVisible();
  expect(saved[2].x * 1600).toBeCloseTo(position.x + position.width / 2, 0);
  expect(saved[2].y * 840).toBeCloseTo(position.y + position.height / 2, 0);
  for (const [width, height] of [[1600,840], [768,1024], [320,568], [844,390], [390,844]]) {
    await page.setViewportSize({ width, height });
    await checkClearance(page);
  }
});

test.describe('touch placement', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('tapping the glass moves the preview outside it, even after rotation', async ({ page }) => {
    await page.route('**/api/stickers', route => route.fulfill({ json: { stickers: [], mine: null } }));
    await page.goto('/');
    await page.getByRole('button', { name: 'Leave your hello' }).tap();
    await page.getByPlaceholder('Your name').fill('Robin');
    await page.getByText('Choose a spot').tap();
    const preview = page.locator('.floating');
    await expect(preview).toBeVisible();
    await page.touchscreen.tap(195, 422);
    await expect(preview).toHaveCSS('left', '195px');
    await checkClearance(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await checkClearance(page);
  });
});
