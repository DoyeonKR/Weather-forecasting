package com.doyeonkr.weather;

import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;

import com.getcapacitor.Bridge;

/**
 * 안드로이드 뒤로가기를 먼저 웹에 묻는다.
 * 설정·검색·공유·레이더 크게 보기 같은 창이 열려 있으면 웹(lib/backStack)이 그 창을 닫고,
 * 열린 창이 없을 때만 원래대로 앱을 닫는다. 예전에는 창이 열려 있어도 뒤로가기가 곧장 앱을 닫았다.
 * 웹이 아직 이 기능을 모르는 예전 코드여도(eojebodaBack 없음) 원래 동작으로 간다.
 */
final class BackToWeb {
    static final String ASK_JS =
        "(function(){try{return typeof window.eojebodaBack==='function'&&window.eojebodaBack()?1:0}catch(e){return 0}})()";

    private BackToWeb() {}

    /** evaluateJavascript 결과: 숫자 1 이면 웹이 뒤로가기를 썼다 */
    static boolean consumed(String jsResult) {
        return "1".equals(jsResult);
    }

    static void install(AppCompatActivity activity, Bridge bridge) {
        activity.getOnBackPressedDispatcher().addCallback(activity, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = bridge != null ? bridge.getWebView() : null;
                if (web == null) {
                    fallBack();
                    return;
                }
                web.evaluateJavascript(ASK_JS, result -> {
                    if (!consumed(result)) fallBack();
                });
            }

            /** 이 콜백을 잠깐 끄고 다시 뒤로가기 → 안드로이드 기본 동작(앱 닫기) */
            private void fallBack() {
                setEnabled(false);
                activity.getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }
}
