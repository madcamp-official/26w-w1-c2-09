#if UNITY_EDITOR
using System.IO;
using UnityEngine;

// 시작 화면의 고양이 그림을 마을의 3D 모델 그대로 투명 배경에 찍는다.
// Unity -batchmode(그래픽 켜 둠) -executeMethod SkytrailCatPortraits.Render 로 돌리면 바깥 폴더에
// 품종마다 RGBA 원본(아래 줄부터, 1280×1280)을 남기고, scripts/park-cat-portraits.py가 webp로 줄여 바꾼다.
public static class SkytrailCatPortraits
{
    // parkCats.js 순서와 같아야 한다.
    private static readonly string[] Ids = { "mochi", "siamese", "gray", "ragdoll", "bobtail", "american", "white", "fold" };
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
        camera.fieldOfView = 22;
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
}
#endif
