using UnityEngine;

internal sealed class ChaseCamera
{
    private const float Radius = .16f;
    private const float Distance = 3.35f;
    private const float MaxTurnSpeed = 105f;
    private const float TurnResponseSeconds = .30f;
    private const float CloseTrackingDistance = .55f;
    private const float ManualGraceSeconds = 1.2f;
    private readonly Transform target;
    private readonly float pivotHeight;
    private readonly Transform camera;
    private readonly Camera view;
    private float yaw;
    private float pitch;
    private float distance;
    private float manualUntil;
    private bool dragging;
    private Vector3 lastPointer;

    internal ChaseCamera(Transform parent, Transform target, float pivotHeight = 1.13f)
    {
        this.target = target;
        this.pivotHeight = pivotHeight;
        view = new GameObject("Third person camera").AddComponent<Camera>();
        camera = view.transform;
        camera.SetParent(parent, false);
        view.fieldOfView = 59;
        view.nearClipPlane = .045f;
        view.farClipPlane = 30;
        view.clearFlags = CameraClearFlags.SolidColor;
        view.backgroundColor = new Color32(243, 232, 212, 255);
    }

    internal Vector3 MoveDirection(float right, float forward) =>
        Quaternion.Euler(0, yaw, 0) * Vector3.ClampMagnitude(new Vector3(right, 0, forward), 1);

    internal void ReadLookInput()
    {
        if (!Input.GetMouseButton(1))
        {
            dragging = false;
            return;
        }
        var pointer = Input.mousePosition;
        if (dragging && !Input.GetMouseButtonDown(1))
        {
            var delta = (pointer - lastPointer) * (205f / Mathf.Max(1, Screen.height));
            Orbit(delta.x, delta.y);
        }
        lastPointer = pointer;
        dragging = true;
    }

    internal void Orbit(float yawDelta, float pitchDelta)
    {
        yaw = Mathf.Repeat(yaw + yawDelta, 360);
        pitch = Mathf.Clamp(pitch + pitchDelta, 10, 55);
        manualUntil = Time.unscaledTime + ManualGraceSeconds;
    }

    internal void CancelLook() => dragging = false;

    internal void ResetView()
    {
        yaw = target.eulerAngles.y;
        pitch = 23;
        distance = Distance;
        manualUntil = 0;
        CancelLook();
        Follow(0);
    }

    internal void TrackOpponent(Vector3 opponentPosition, float seconds)
    {
        if (dragging || Time.unscaledTime < manualUntil) return;
        var bearing = opponentPosition - target.position;
        bearing.y = 0;
        // Keep the current heading while the characters overlap or pass very close.
        if (bearing.sqrMagnitude < CloseTrackingDistance * CloseTrackingDistance) return;

        var desiredYaw = Mathf.Atan2(bearing.x, bearing.z) * Mathf.Rad2Deg;
        var dt = Mathf.Min(seconds, .05f);
        var error = Mathf.Abs(Mathf.DeltaAngle(yaw, desiredYaw));
        var step = Mathf.Min(MaxTurnSpeed * dt, error * (1 - Mathf.Exp(-dt / TurnResponseSeconds)));
        yaw = Mathf.Repeat(Mathf.MoveTowardsAngle(yaw, desiredYaw, step), 360);
    }

    internal void Follow(float seconds)
    {
        var pivot = target.position + Vector3.up * pivotHeight;
        var arm = Quaternion.Euler(pitch, yaw, 0) * (Vector3.back * Distance);
        arm.y = Mathf.Min(arm.y, ChaseRoom.Height - Radius - .12f - pivot.y);
        float room = arm.magnitude;
        var direction = arm / room;
        if (Physics.SphereCast(pivot, Radius, direction, out var hit, room, ChaseRoom.ObstacleMask, QueryTriggerInteraction.Ignore))
            room = Mathf.Max(0, hit.distance - .025f);

        distance = Mathf.Min(room, Mathf.MoveTowards(distance, room, seconds * 8));
        var offset = direction * distance;
        // At the wall, keep the view above the sitter when there is little room behind them.
        offset.y += Mathf.Clamp01(1 - distance / .85f) * .68f;
        camera.position = pivot + offset;
        camera.LookAt(pivot + MoveDirection(0, .55f) - Vector3.up * .10f);
    }

    internal Vector3 Project(Vector3 point) => view.WorldToViewportPoint(point);

    internal bool CanSee(Vector3 point) =>
        !Physics.Linecast(camera.position, point, ChaseRoom.ObstacleMask, QueryTriggerInteraction.Ignore);

    internal void FaceCamera(Transform marker) => marker.rotation = camera.rotation;
}
