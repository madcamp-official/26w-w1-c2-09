#if UNITY_EDITOR
using System.IO;
using UnityEngine;

// 시작 화면의 고양이 그림을 마을의 3D 모델 그대로 투명 배경에 찍는다.
// Unity -batchmode(그래픽 켜 둠) -executeMethod SkytrailCatPortraits.Render 로 돌리면 바깥 폴더에
// 품종마다 RGBA 원본(아래 줄부터, 1280×1280)을 남기고, scripts/park-cat-portraits.py가 webp로 줄여 바꾼다.
public static class SkytrailCatPortraits
{
    // parkCats.js 순서와 같아야 한다.
    private static readonly string[] Ids = { "mochi", "siamese", "gray", "ragdoll", "calico", "american", "white", "fold" };
    private const int Size = 1280;

    public static void Render()
    {
        var output = Path.GetFullPath(Path.Combine(Application.dataPath, "../../../.park-cat-portraits"));
        Directory.CreateDirectory(output);
        RenderSettings.fog = false;
        var stage = new GameObject("고양이 사진관").transform;
        var camera = new GameObject("사진기").AddComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color(0, 0, 0, 0);
        // 샴의 긴 꼬리 끝까지 들어온다. 이 값이나 고양이 크기를 바꾸면 intro.css의 .cat-turntable-box canvas 위치도 다시 맞춘다.
        camera.fieldOfView = 26;
        // 고양이 왼쪽 앞, 조금 위에서 온몸이 여백과 함께 들어오게 찍는다.
        camera.transform.position = new Vector3(-2.19f, 1.36f, 2.75f);
        camera.transform.LookAt(new Vector3(.02f, .40f, .02f));
        var target = new RenderTexture(Size, Size, 24, RenderTextureFormat.ARGB32) { antiAliasing = 8 };
        camera.targetTexture = target;
        var picture = new Texture2D(Size, Size, TextureFormat.RGBA32, false);
        for (int breed = 0; breed < Ids.Length; breed++)
        {
            var cat = new GameObject("고양이").transform;
            cat.SetParent(stage, false);
            var model = new MochiModel(cat, breed, detailed: true);
            // 게임에서만 쓰는 쉼 발바닥 표시는 빼고, 고개를 사진기 쪽으로 살짝 돌려 갸웃하게 한다.
            model.Marker.gameObject.SetActive(false);
            model.HeadJoint.localRotation = Quaternion.Euler(-5, -22, 7);
            camera.Render();
            RenderTexture.active = target;
            picture.ReadPixels(new Rect(0, 0, Size, Size), 0, 0);
            picture.Apply();
            RenderTexture.active = null;
            File.WriteAllBytes(Path.Combine(output, Ids[breed] + ".rgba"), picture.GetRawTextureData());
            Object.DestroyImmediate(cat.gameObject);
        }
        Debug.Log($"고양이 그림 {Ids.Length}장을 {output}에 저장했다.");
    }

    private const int TurnFrames = 36, TurnColumns = 6, TurnWidth = 736, TurnHeight = 432;

    // 시작 화면에서 고양이를 돌려 볼 때 쓰는 그림. 한 바퀴를 10도씩 36장 찍어 6×6 한 장으로 모은다.
    // 첫 칸은 Render의 그림과 같은 각도이고, 돌릴 때 꼬리가 잘리지 않게 화면만 넓다(CatTurntable.jsx, intro.css의 .cat-turntable과 짝).
    // 저장소 루트에서 webp로 바꾼다:
    //   for f in .park-cat-turns/*.pam; do cwebp -q 80 -m 6 "$f" -o "src/assets/village/turn/$(basename "$f" .pam).webp"; done
    public static void RenderTurns()
    {
        var output = Path.GetFullPath(Path.Combine(Application.dataPath, "../../../.park-cat-turns"));
        Directory.CreateDirectory(output);
        RenderSettings.fog = false;
        var camera = new GameObject("사진기").AddComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color(0, 0, 0, 0);
        camera.fieldOfView = 24;
        camera.transform.position = new Vector3(-2.19f, 1.36f, 2.75f);
        camera.transform.LookAt(new Vector3(.02f, .40f, .02f));
        var target = new RenderTexture(TurnWidth * 2, TurnHeight * 2, 24, RenderTextureFormat.ARGB32) { antiAliasing = 8 };
        var half = new RenderTexture(TurnWidth, TurnHeight, 0, RenderTextureFormat.ARGB32);
        camera.targetTexture = target;
        int rows = TurnFrames / TurnColumns;
        var sheet = new Texture2D(TurnWidth * TurnColumns, TurnHeight * rows, TextureFormat.RGBA32, false);
        for (int breed = 0; breed < Ids.Length; breed++)
        {
            var cat = new GameObject("고양이").transform;
            var model = new MochiModel(cat, breed, detailed: true);
            model.Marker.gameObject.SetActive(false);
            model.HeadJoint.localRotation = Quaternion.Euler(-5, -22, 7);
            for (int frame = 0; frame < TurnFrames; frame++)
            {
                cat.rotation = Quaternion.Euler(0, frame * 360f / TurnFrames, 0);
                camera.Render();
                Graphics.Blit(target, half);
                RenderTexture.active = half;
                sheet.ReadPixels(new Rect(0, 0, TurnWidth, TurnHeight), frame % TurnColumns * TurnWidth, (rows - 1 - frame / TurnColumns) * TurnHeight);
                RenderTexture.active = null;
            }
            sheet.Apply();
            WritePam(Path.Combine(output, Ids[breed] + ".pam"), sheet);
            Object.DestroyImmediate(cat.gameObject);
        }
        Debug.Log($"돌려 보는 고양이 그림 {Ids.Length}장을 {output}에 저장했다.");
    }

    // cwebp가 바로 읽는 PAM으로 쓴다. Unity는 아래 줄부터 담으므로 위아래를 뒤집는다.
    private static void WritePam(string path, Texture2D picture)
    {
        var pixels = picture.GetRawTextureData();
        int stride = picture.width * 4;
        using var file = File.Create(path);
        var header = System.Text.Encoding.ASCII.GetBytes(
            $"P7\nWIDTH {picture.width}\nHEIGHT {picture.height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n");
        file.Write(header, 0, header.Length);
        for (int row = picture.height - 1; row >= 0; row--) file.Write(pixels, row * stride, stride);
    }
}
#endif
