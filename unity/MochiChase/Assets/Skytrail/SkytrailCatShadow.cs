using System.Collections.Generic;
using UnityEngine;

// 고양이 모양 그림자. 지금 자세 그대로의 메시를 바닥 면에 눌러 그리므로 걷기, 눕기, 춤, 모자까지 따라간다.
internal static class SkytrailCatShadow
{
    // 고양이 셰이더의 빛과 같은 쪽으로 기운다. 발밑을 기준으로 기울여서 뛰어올라도 그림자는 바로 아래에 남는다.
    private const float LeanX = .36f, LeanZ = -.31f, SmallestPart = .055f;
    // 부딪히지 않는 장식인 길 디딤돌(윗면 .043)에 묻히지 않는 높이
    private const float Lift = .047f;
    private static readonly List<MeshFilter> parts = new();
    private static Material material;
    private static MaterialPropertyBlock look;

    internal static void Draw(Transform cat, Transform model, Camera view)
    {
        if (!model || !Physics.Raycast(cat.position + Vector3.up * .3f, Vector3.down, out var floor,
                2.2f, ChaseRoom.ObstacleMask)) return;
        if (!material) material = new Material(Resources.Load<Shader>("SkytrailShadow"));
        look ??= new MaterialPropertyBlock();
        var press = Press(cat.position.y, floor.point, floor.normal);
        model.GetComponentsInChildren(false, parts);
        foreach (var part in parts)
        {
            var mesh = part.sharedMesh;
            if (!mesh) continue;
            // 눈, 코, 수염처럼 윤곽에 드러나지 않는 조각은 건너뛴다.
            var size = Vector3.Scale(mesh.bounds.size, part.transform.lossyScale);
            float a = Mathf.Abs(size.x), b = Mathf.Abs(size.y), c = Mathf.Abs(size.z);
            if (a + b + c - Mathf.Max(a, b, c) - Mathf.Min(a, b, c) < SmallestPart) continue;
            part.GetComponent<Renderer>().GetPropertyBlock(look);
            for (int i = 0; i < mesh.subMeshCount; i++)
                Graphics.DrawMesh(mesh, press * part.transform.localToWorldMatrix, material, 0, view, i, look, false, false);
        }
    }

    private static Matrix4x4 Press(float feet, Vector3 floor, Vector3 normal)
    {
        float slopeX = 0, slopeZ = 0;
        if (normal.y > .5f) (slopeX, slopeZ) = (-normal.x / normal.y, -normal.z / normal.y);
        var press = Matrix4x4.identity;
        press.m01 = LeanX;
        press.m03 = -LeanX * feet;
        press.m21 = LeanZ;
        press.m23 = -LeanZ * feet;
        press.m10 = slopeX;
        press.m11 = slopeX * LeanX + slopeZ * LeanZ;
        press.m12 = slopeZ;
        press.m13 = floor.y + Lift - slopeX * (floor.x + LeanX * feet) - slopeZ * (floor.z + LeanZ * feet);
        return press;
    }
}
