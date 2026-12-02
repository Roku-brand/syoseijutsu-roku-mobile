import { expect, test } from '@playwright/test';

for (const width of [320, 390, 430, 768]) {
  test(`座右の銘が複数行でも巻物の内側に収まる (${width}px)`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/my-os');
    const card = page.getByTestId('personal-principle-card');
    const content = page.getByTestId('personal-principle-content');
    await expect(card).toBeVisible({ timeout: 30000 });
    for (const text of [
      '志は高く、腰は低く。',
      '理解されなくてもいい、結果が全てを証明する。',
      '焦らず考える。\n自分の意志で選ぶ。\n選んだ道を歩き続ける。',
      '大切なことを忘れず、自分で考え、誠実に行動する。'.repeat(4),
    ]) {
      await page.getByTestId('personal-principle-edit').click();
      await page.getByRole('textbox', { name: '座右の銘' }).fill(text);
      await page.getByRole('button', { name: '保存する' }).click();
      await expect(page.getByTestId('personal-principle-value')).toHaveText(text);
      await expect.poll(async () => {
        const outer = await card.boundingBox();
        const inner = await content.boundingBox();
        if (!outer || !inner) return false;
        return inner.y >= outer.y + outer.height * 0.18 - 1
          && inner.y + inner.height <= outer.y + outer.height * 0.82 + 1;
      }).toBe(true);
      const outer = (await card.boundingBox())!;
      const next = (await page.getByTestId('favorites-overview').boundingBox())!;
      expect(next.y).toBeGreaterThanOrEqual(outer.y + outer.height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width === 390 && text.includes('\n')) await page.screenshot({ path: test.info().outputPath('principle-three-lines.png') });
    }
  });
}
