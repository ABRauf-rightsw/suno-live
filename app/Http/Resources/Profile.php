<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class Profile extends JsonResource
{
    public function toArray($request): array
    {
        $self = $request->user()?->id === $this->id;

        // v1 Android clients use verified to decide whether the account may enter the app.
        return $this->resource->toArray() + ['gender' => $this->when($self || $this->show_gender, $this->gender), 'show_gender' => $this->when($self, $this->show_gender), 'verified' => $this->status === 'active', 'email_verified' => $this->when($self, $this->hasVerifiedEmail())];
    }
}
