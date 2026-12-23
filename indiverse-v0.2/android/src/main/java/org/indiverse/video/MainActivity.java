package org.indiverse.video;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import java.io.*;
import java.util.*;

public class MainActivity extends Activity {
 private static final String HOST="appassets.androidplatform.net";
 private WebView view; private ValueCallback<Uri[]> chooser;
 private final prism.bridge.Prism prism=new prism.bridge.Prism();
 public final class NativePrism {
  @JavascriptInterface public String execute(String operation,String body){
   try {if(!operation.equals("analyze")&&!operation.equals("visual"))return prism.error("Unsupported operation");if(body.length()>32768)return prism.error("Input too long");return prism.execute("/"+operation,body);}catch(Exception e){return prism.error(String.valueOf(e.getMessage()));}
  }
 }
 @Override public void onCreate(Bundle saved){super.onCreate(saved);view=new WebView(this);setContentView(view);WebSettings s=view.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMediaPlaybackRequiresUserGesture(true);view.addJavascriptInterface(new NativePrism(),"IndiversePrism");
 view.setWebViewClient(new WebViewClient(){
  @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){return !local(r.getUrl());}
  @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
   Uri u=r.getUrl();if(!local(u))return response("text/plain",403,new ByteArrayInputStream(new byte[0]));
   String path=u.getPath();if(path==null||path.equals("/"))path="/index.html";if(path.contains(".."))return response("text/plain",403,new ByteArrayInputStream(new byte[0]));
   if(path.equals("/api/voice/status"))return response("application/json",200,new ByteArrayInputStream("{\"ready\":false}".getBytes()));
   if(path.startsWith("/api/"))return response("application/json",503,new ByteArrayInputStream("{\"error\":\"Offline runtime\"}".getBytes()));
   try {return response(mime(path),200,getAssets().open("web"+path));}catch(IOException e){return response("text/plain",404,new ByteArrayInputStream(new byte[0]));}
  }
 });
 view.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){if(chooser!=null)chooser.onReceiveValue(null);chooser=cb;try{startActivityForResult(p.createIntent(),42);}catch(Exception e){chooser.onReceiveValue(null);chooser=null;}return true;}});
 view.loadUrl("https://"+HOST+"/");
 }
 private static boolean local(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost());}
 private static String mime(String p){if(p.endsWith(".js")||p.endsWith(".mjs"))return "text/javascript";if(p.endsWith(".wasm"))return "application/wasm";if(p.endsWith(".html"))return "text/html";if(p.endsWith(".css"))return "text/css";if(p.endsWith(".json"))return "application/json";if(p.endsWith(".svg"))return "image/svg+xml";if(p.endsWith(".png"))return "image/png";if(p.endsWith(".jpg")||p.endsWith(".jpeg"))return "image/jpeg";if(p.endsWith(".mp3"))return "audio/mpeg";if(p.endsWith(".woff2"))return "font/woff2";return "application/octet-stream";}
 private static WebResourceResponse response(String m,int status,InputStream input){Map<String,String> headers=new HashMap<>();headers.put("Cross-Origin-Opener-Policy","same-origin");headers.put("Cross-Origin-Embedder-Policy","require-corp");return new WebResourceResponse(m,null,status,status==200?"OK":"Unavailable",headers,input);}
 @Override protected void onActivityResult(int req,int result,Intent intent){super.onActivityResult(req,result,intent);if(req==42&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,intent));chooser=null;}}
 @Override public void onBackPressed(){if(view.canGoBack())view.goBack();else super.onBackPressed();}
}
