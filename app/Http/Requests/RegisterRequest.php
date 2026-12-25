<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->email)) {
            $this->merge(['email' => strtolower($this->email)]);
        }
    }

    public function rules(): array
    {
        return ['name' => 'required|string|max:60', 'username' => 'required|alpha_dash:ascii|min:3|max:30|unique:users', 'email' => ['required', 'email', 'max:254', 'unique:users', Rule::notIn([config('starter.admin_email'), 'user@example.com', 'host@example.com'])], 'password' => 'required|string|min:10|max:72|confirmed', 'country' => ['required', Rule::exists('countries', 'code')->where('enabled', true)], 'birth_date' => 'required|date_format:Y-m-d|before_or_equal:'.now()->subYearsNoOverflow(18)->toDateString(), 'gender' => 'required|string|max:30', 'show_gender' => 'sometimes|boolean', 'avatar' => 'sometimes|image|mimes:jpg,png,webp|max:2048|dimensions:max_width=3000,max_height=3000'];
    }
}
