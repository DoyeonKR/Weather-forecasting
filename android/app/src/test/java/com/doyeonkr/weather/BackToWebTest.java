package com.doyeonkr.weather;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class BackToWebTest {
    @Test
    public void only_one_means_web_closed_a_window() {
        assertTrue(BackToWeb.consumed("1"));
        // 열린 창 없음, 예전 웹(함수 없음), 웹뷰가 아직 안 뜸 → 앱 기본 동작
        assertFalse(BackToWeb.consumed("0"));
        assertFalse(BackToWeb.consumed("null"));
        assertFalse(BackToWeb.consumed(null));
        assertFalse(BackToWeb.consumed("\"1\""));
    }
}
