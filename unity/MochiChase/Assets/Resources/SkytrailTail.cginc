// 고양이와 그림자 셰이더가 함께 쓰는 꼬리 움직임.
// 중심선을 따라 물결을 흘리고, 단면은 휜 중심선에 맞춰 돌려 꼬리 굵기가 그대로 남게 한다.
#ifndef SKYTRAIL_TAIL_INCLUDED
#define SKYTRAIL_TAIL_INCLUDED

float4 _Bend; // 좌우, 위아래로 휘는 각(라디안)
float4 _Wave; // 좌우, 위아래 물결의 크기(라디안)와 각각의 위상

// 꼬리뼈의 한 점을 뿌리를 중심으로 돌린다. 위아래 각이 양수면 끝이 올라간다.
float3 SwingTail(float3 p, float along)
{
    float2 turn = _Bend.xy * along * (.35 + .65 * along)
        + _Wave.xy * along * sin(_Wave.zw - float2(3.4, 2.8) * along);
    float2 s = sin(turn), c = cos(turn);
    p.xz = float2(c.x * p.x + s.x * p.z, c.x * p.z - s.x * p.x);
    p.yz = float2(c.y * p.y - s.y * p.z, c.y * p.z + s.y * p.y);
    return p;
}

// spine은 중심선의 (y, z)와 그 자리에서 나아가는 방향의 (y, z)이다.
void BendTail(inout float3 position, inout float3 normal, float along, float4 spine)
{
    if (dot(abs(_Bend.xy), 1) + dot(abs(_Wave.xy), 1) < .0001) return;
    const float Step = .02;
    float3 centre = float3(0, spine.xy), heading = float3(0, spine.zw);
    float3 from = normalize(heading);
    float3 to = normalize(SwingTail(centre + heading * Step, along + Step) - SwingTail(centre - heading * Step, along - Step));
    float3 axis = cross(from, to);
    float turned = dot(from, to);
    float3 offset = position - centre;
    position = SwingTail(centre, along) + offset * turned + cross(axis, offset) + axis * dot(axis, offset) / (1 + turned);
    normal = normal * turned + cross(axis, normal) + axis * dot(axis, normal) / (1 + turned);
}

#endif
